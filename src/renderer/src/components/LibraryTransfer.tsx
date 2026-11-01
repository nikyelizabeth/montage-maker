import { useEffect, useState } from 'react'
import {
  AREA_KIND_LABEL,
  folderPath,
  type AssetView,
  type LibrarySnapshot,
  type ModePlan,
  type TransferPlan,
  type TransferProgress
} from '../../../shared/library'
import { errText } from './ProtectionDialogs'
import { formatBytes } from './StorageDialog'

const count = (n: number, one: string, many = `${one}s`): string => `${n.toLocaleString()} ${n === 1 ? one : many}`

function useTransferProgress(active: boolean): TransferProgress | null {
  const [p, setP] = useState<TransferProgress | null>(null)
  useEffect(() => (active ? window.api.library.onTransferProgress(setP) : undefined), [active])
  return p
}

function Progress({ p }: { p: TransferProgress | null }): React.JSX.Element {
  return (
    <p className="muted small" role="status">
      {p ? `${p.items.toLocaleString()} of ${count(p.of, 'item')} · ${formatBytes(p.done)} of ${formatBytes(p.total)}` : 'Starting…'}
    </p>
  )
}

function spaceLine(need: number, free: number | null): string {
  return `The Library’s drive needs ${formatBytes(need)} free for this (${free === null ? 'free space unknown' : `${formatBytes(free)} free`}); old copies are kept until the new ones are checked.`
}

const destName = (lib: LibrarySnapshot, folderId: string | null): string =>
  folderId ? `“${folderPath(lib.folders, folderId).map((f) => f.name).join(' / ')}”` : lib.mode === 'encrypted' ? 'the Library (not in a folder)' : '“Not in a folder”'

/**
 * Moving or copying Library items into a folder whose protection differs: what changes is explained
 * and confirmed first, with the space it needs. Weaker protection needs an explicit tick.
 */
export function TransferDialog({
  lib,
  ids,
  folderId,
  kind,
  onClose,
  onNotice
}: {
  lib: LibrarySnapshot
  ids: string[]
  folderId: string | null
  kind: 'move' | 'copy'
  onClose: () => void
  onNotice: (m: string) => void
}): React.JSX.Element {
  const [plan, setPlan] = useState<TransferPlan | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [ok, setOk] = useState(false)
  const [busy, setBusy] = useState(false)
  const progress = useTransferProgress(busy)
  useEffect(() => {
    window.api.library.planTransfer(ids, folderId, kind).then(setPlan, (e) => setError(errText(e)))
  }, [ids, folderId, kind])
  const verb = kind === 'move' ? 'Move' : 'Copy'
  const needsOk = !!plan && (plan.plainCopies > 0 || plan.weaker)
  const run = async (): Promise<void> => {
    setBusy(true)
    setError(null)
    try {
      const r = await window.api.library.transfer(ids, folderId, kind)
      const done = r.moved + r.copied + r.refiled
      onNotice(
        `${kind === 'move' ? 'Moved' : 'Copied'} ${done.toLocaleString()} of ${count(ids.length, 'item')} to ${destName(lib, folderId)}` +
          (r.stopped
            ? '. Stopped because a folder involved was locked; the rest stay where they were.'
            : r.failed
              ? `; ${r.failed.toLocaleString()} couldn't be (missing, changed or unreadable files stay where they were).`
              : '.')
      )
      onClose()
    } catch (err) {
      setError(errText(err))
      setBusy(false)
    }
  }
  return (
    <div className="modal-backdrop" onKeyDown={(e) => e.key === 'Escape' && !busy && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="transfer-title">
        <h2 id="transfer-title">
          {verb} {count(ids.length, 'item')} to {destName(lib, folderId)}?
        </h2>
        {!plan && !error && <p className="muted">Checking…</p>}
        {plan && (
          <>
            <p>
              From: {plan.from.map((k) => AREA_KIND_LABEL[k]).join(', ')}. To: {AREA_KIND_LABEL[plan.to]}.
            </p>
            {plan.sameArea === plan.count ? (
              <p className="muted small">These items are stored that way already; only their folder changes.</p>
            ) : (
              <>
                <p className="muted small">
                  {count(plan.count - plan.sameArea, 'item')} ({formatBytes(plan.bytes)}) {plan.count - plan.sameArea === 1 ? 'is' : 'are'} written again for the new
                  protection and checked against the original.{' '}
                  {kind === 'move'
                    ? 'Each keeps its place in projects and collections; any old copy inside the Library is set aside with removed items only after the new one is checked.'
                    : 'The originals stay as they are; the copies are new Library items.'}
                </p>
                <p className="muted small">{spaceLine(plan.need, plan.free)}</p>
              </>
            )}
            {plan.references > 0 && (
              <p className="muted small">
                {count(plan.references, 'file')} {plan.references === 1 ? 'is' : 'are'} outside the Library: {plan.references === 1 ? 'it gets an encrypted copy' : 'they get encrypted copies'}, and the
                original{plan.references === 1 ? ' stays where it is' : 's stay where they are'}, unencrypted. Nothing deletes {plan.references === 1 ? 'it' : 'them'}.
              </p>
            )}
            {plan.otherPassword && <p className="muted small">Items take the destination’s password; the password they had no longer opens them.</p>}
            {needsOk && (
              <div className="danger-box">
                {plan.plainCopies > 0 ? (
                  <p>
                    {count(plan.plainCopies, 'encrypted item')} become{plan.plainCopies === 1 ? 's an unencrypted copy' : ' unencrypted copies'}: anyone who can open the Library
                    folder can read {plan.plainCopies === 1 ? 'it' : 'them'}. {plan.plainCopies === 1 ? 'It is' : 'They are'} labelled “Unencrypted copy”.
                  </p>
                ) : (
                  <p>Some items lose their own password: the shared password will open them.</p>
                )}
                <label className="check">
                  <input
                    type="checkbox"
                    checked={ok}
                    title="Confirms you have read the warning above. Required before these items can be moved or copied to weaker protection."
                    onChange={(e) => setOk(e.target.checked)}
                  />
                  I understand
                </label>
              </div>
            )}
            {plan.missing > 0 && (
              <p className="warn">
                {count(plan.missing, 'file')} {plan.missing === 1 ? 'is' : 'are'} missing and can’t be copied; relink {plan.missing === 1 ? 'it' : 'them'} first.
              </p>
            )}
            {plan.short && <p className="warn">There isn’t enough free space on the Library’s drive.</p>}
          </>
        )}
        {busy && <Progress p={progress} />}
        {error && <p className="warn">{error}</p>}
        <div className="modal-actions row">
          <button
            className="primary"
            disabled={!plan || busy || plan.short || (needsOk && !ok)}
            title={
              !plan
                ? 'Still checking what this needs.'
                : busy
                  ? 'Working; progress is shown above.'
                  : plan.short
                    ? 'Not enough free space on the Library’s drive for the new copies.'
                    : needsOk && !ok
                      ? 'Tick “I understand” first: some items get weaker protection.'
                      : kind === 'move'
                        ? 'Move the items; each new copy is checked before any old copy inside the Library is set aside.'
                        : 'Make new Library items in the destination; the originals stay as they are.'
            }
            onClick={() => void run()}
          >
            {busy ? `${verb === 'Move' ? 'Moving' : 'Copying'}…` : `${verb} ${count(ids.length, 'item')}`}
          </button>
          <button onClick={onClose} disabled={busy}>
            Cancel
          </button>
        </div>
      </div>
    </div>
  )
}

/** Mode C: everything in the Library encrypted with the shared password, after a verified migration. */
export function EncryptLibraryDialog({ onClose, onNotice }: { onClose: () => void; onNotice: (m: string) => void }): React.JSX.Element {
  const [plan, setPlan] = useState<ModePlan | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const progress = useTransferProgress(busy)
  useEffect(() => {
    window.api.library.planEncrypt().then(setPlan, (e) => setError(errText(e)))
  }, [])
  const run = async (): Promise<void> => {
    setBusy(true)
    setError(null)
    try {
      const r = await window.api.library.encrypt()
      onNotice(
        r.done
          ? 'The whole Library is encrypted now.'
          : `${r.moved.toLocaleString()} of ${count(plan?.items ?? 0, 'item')} encrypted${r.failed ? `; ${r.failed.toLocaleString()} couldn't be` : ''}${r.stopped ? '; stopped because the Library was locked' : ''}. The Library stays mixed until everything is encrypted; run this again to finish.`
      )
      onClose()
    } catch (err) {
      setError(errText(err))
      setBusy(false)
    }
  }
  return (
    <div className="modal-backdrop" onKeyDown={(e) => e.key === 'Escape' && !busy && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="enc-lib-title">
        <h2 id="enc-lib-title">Encrypt the whole Library?</h2>
        <p>
          Everything in the Library becomes encrypted with the shared password: items, folders, titles, tags, collections and the list of projects using them. Folders with
          their own password keep it. While the Library is locked, nothing in it can be seen.
        </p>
        <p className="muted small">
          Unencrypted folders can’t be made in an encrypted Library. For unencrypted copies use “Save unencrypted copy…”, which writes them to a normal folder outside the
          Library. Finished exports, conversions and splits are no longer added to the Library by themselves.
        </p>
        {!plan && !error && <p className="muted">Checking…</p>}
        {plan && !plan.ready && <p className="warn">Unlock protected folders (the shared password) first.</p>}
        {plan?.ready && (
          <>
            {plan.items > 0 ? (
              <p className="muted small">
                {count(plan.items, 'item')} ({formatBytes(plan.bytes)}) get{plan.items === 1 ? 's an encrypted copy' : ' encrypted copies'}, each checked against its original.
                {plan.references > 0 &&
                  ` ${count(plan.references, 'file')} outside the Library stay${plan.references === 1 ? 's' : ''} where ${plan.references === 1 ? 'it is' : 'they are'}, unencrypted; nothing deletes ${plan.references === 1 ? 'it' : 'them'}.`}
                {plan.plainCopies > 0 &&
                  ` ${count(plan.plainCopies, 'unencrypted copy', 'unencrypted copies')} inside the Library ${plan.plainCopies === 1 ? 'is' : 'are'} set aside with removed items once ${plan.plainCopies === 1 ? 'its' : 'their'} encrypted copy is checked (Empty removed items deletes them; that is not secure erasure).`}
              </p>
            ) : (
              <p className="muted small">No items need encrypting.</p>
            )}
            {plan.items > 0 && <p className="muted small">{spaceLine(plan.need, plan.free)}</p>}
            <p className="muted small">
              {count(plan.folders, 'unencrypted folder')} and {count(plan.collections, 'collection')} move into the encrypted part. A copy of the Library’s lists, encrypted with
              the shared password, is kept in its backups folder.
            </p>
            {plan.missing > 0 && (
              <p className="warn">
                {count(plan.missing, 'file')} {plan.missing === 1 ? 'is' : 'are'} missing and can’t be encrypted; the Library stays mixed until {plan.missing === 1 ? 'it is' : 'they are'}{' '}
                relinked or removed.
              </p>
            )}
            {plan.short && <p className="warn">There isn’t enough free space on the Library’s drive.</p>}
          </>
        )}
        {busy && <Progress p={progress} />}
        {error && <p className="warn">{error}</p>}
        <div className="modal-actions row">
          <button
            className="primary"
            disabled={!plan?.ready || busy || plan.short}
            title={
              !plan
                ? 'Still checking what this needs.'
                : !plan.ready
                  ? 'Unlock protected folders with the shared password first.'
                  : busy
                    ? 'Encrypting; progress is shown above.'
                    : plan.short
                      ? 'Not enough free space on the Library’s drive for the encrypted copies.'
                      : 'Encrypt everything in the Library with the shared password. Files outside the Library are not changed and stay unencrypted.'
            }
            onClick={() => void run()}
          >
            {busy ? 'Encrypting…' : 'Encrypt the Library'}
          </button>
          <button onClick={onClose} disabled={busy}>
            Cancel
          </button>
        </div>
      </div>
    </div>
  )
}

/** Back to mixed folders; nothing is decrypted. */
export function LeaveEncryptedDialog({ onClose, onNotice }: { onClose: () => void; onNotice: (m: string) => void }): React.JSX.Element {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  return (
    <div className="modal-backdrop" onKeyDown={(e) => e.key === 'Escape' && !busy && onClose()}>
      <div className="modal" role="alertdialog" aria-modal="true" aria-labelledby="leave-enc-title">
        <h2 id="leave-enc-title">Stop encrypting the whole Library?</h2>
        <p>
          Nothing is decrypted. Items not in a folder move into a new encrypted folder, “Encrypted Library items”, and every folder stays encrypted. The top level becomes
          unencrypted again: new folders made there are unencrypted, and the names of encrypted folders show there only as neutral labels.
        </p>
        <p className="muted small">Moving items into an unencrypted folder later asks each time and labels them “Unencrypted copy”.</p>
        {error && <p className="warn">{error}</p>}
        <div className="modal-actions row">
          <button
            disabled={busy}
            title="Make the top level unencrypted again. Nothing is decrypted: items not in a folder go into an encrypted folder and every folder stays encrypted."
            onClick={async () => {
              setBusy(true)
              try {
                await window.api.library.leaveEncrypted()
                onNotice('The Library is no longer encrypted as a whole; its folders stay encrypted.')
                onClose()
              } catch (err) {
                setError(errText(err))
                setBusy(false)
              }
            }}
          >
            Stop encrypting the whole Library
          </button>
          <button className="primary" onClick={onClose} disabled={busy}>
            Keep it encrypted
          </button>
        </div>
      </div>
    </div>
  )
}

/** The separate unencrypted destination: copies written to a normal folder outside the Library. */
export function SaveCopiesDialog({ items, onClose, onNotice }: { items: AssetView[]; onClose: () => void; onNotice: (m: string) => void }): React.JSX.Element {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const progress = useTransferProgress(busy)
  const encrypted = items.filter((a) => a.storage.type === 'object' && a.storage.encrypted).length
  return (
    <div className="modal-backdrop" onKeyDown={(e) => e.key === 'Escape' && !busy && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="save-copies-title">
        <h2 id="save-copies-title">Save unencrypted copies of {count(items.length, 'item')}?</h2>
        <p>
          They are written to a folder you choose, outside the Library, under their original file names (no file there is replaced). They are not added to the Library.
        </p>
        {encrypted > 0 && (
          <div className="danger-box">
            <p>
              {count(encrypted, 'item')} {encrypted === 1 ? 'is' : 'are'} encrypted in the Library. The copies are not: anyone who can open that folder can read them.
            </p>
          </div>
        )}
        {busy && <Progress p={progress} />}
        {error && <p className="warn">{error}</p>}
        <div className="modal-actions row">
          <button
            className="primary"
            disabled={busy}
            title={
              busy
                ? 'Saving; progress is shown above.'
                : 'Pick a normal folder outside the Library and write unencrypted copies there. Existing files are not replaced; the Library is not changed.'
            }
            onClick={async () => {
              setBusy(true)
              setError(null)
              try {
                const r = await window.api.library.saveCopies(items.map((a) => a.id))
                if (!r) return setBusy(false)
                if ('error' in r) {
                  setError(r.error)
                  return setBusy(false)
                }
                onNotice(
                  `Saved ${count(r.copied, 'unencrypted copy', 'unencrypted copies')}${r.failed ? `; ${r.failed.toLocaleString()} couldn't be saved` : ''}${r.stopped ? '; stopped because a folder was locked' : ''}.`
                )
                onClose()
              } catch (err) {
                setError(errText(err))
                setBusy(false)
              }
            }}
          >
            {busy ? 'Saving…' : 'Choose folder and save…'}
          </button>
          <button onClick={onClose} disabled={busy}>
            Cancel
          </button>
        </div>
      </div>
    </div>
  )
}

/** Adding protected items to a collection stored in the unencrypted index records their ids there. */
export function CollectionAddDialog({ name, onConfirm, onCancel }: { name: string; onConfirm: () => void; onCancel: () => void }): React.JSX.Element {
  return (
    <div className="modal-backdrop" onKeyDown={(e) => e.key === 'Escape' && onCancel()}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="col-add-title">
        <h2 id="col-add-title">Add protected items to “{name}”?</h2>
        <p>
          This collection is stored unencrypted. It will list these protected items by an id only (no names, pictures or details); they stay encrypted and show in the
          collection only while their folder is unlocked. Nothing is copied or moved.
        </p>
        <div className="modal-actions row">
          <button
            className="primary"
            title="List these items in the collection by id only. They stay encrypted and appear in it only while their folder is unlocked."
            onClick={onConfirm}
          >
            Add
          </button>
          <button onClick={onCancel}>Cancel</button>
        </div>
      </div>
    </div>
  )
}
