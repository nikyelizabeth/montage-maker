import { IMPORT_LIMITS as L } from './limits'
import { parseGltf } from './gltf'
import { parseObj } from './obj'
import { ImportError, type ImportedModel, type ImportOptions } from './types'

export { IMPORT_LIMITS } from './limits'
export { parseGltf, splitGlb } from './gltf'
export { parseObj, parseMtl } from './obj'
export { ImportError, isSafeRelativeUri, type ImportedModel, type ImportOptions } from './types'

export const FBX_REFUSE_MESSAGE =
  'FBX is not supported yet. Export the model as glTF/GLB or OBJ from your 3D tool and import that instead.'

const FBX_MAGIC = 'Kaydara FBX Binary'

/** Import a model file by name + bytes. Format comes from content first, then the extension. FBX is refused, never attempted. */
export function importModel(fileName: string, bytes: Uint8Array, opts: ImportOptions = {}): ImportedModel {
  if (bytes.length > L.maxFileBytes) throw new ImportError('Model file is larger than the import limit', 'too-large')
  const ext = /\.([a-z0-9]+)$/i.exec(fileName)?.[1]?.toLowerCase() ?? ''
  const head = new TextDecoder().decode(bytes.subarray(0, 32))
  if (ext === 'fbx' || head.startsWith(FBX_MAGIC) || /^;\s*FBX/.test(head)) throw new ImportError(FBX_REFUSE_MESSAGE, 'fbx')
  if (ext === 'glb' || ext === 'gltf') return parseGltf(bytes, opts)
  if (ext === 'obj') return parseObj(new TextDecoder().decode(bytes), undefined, opts)
  throw new ImportError(`Unsupported model format ".${ext}". Use glTF/GLB or OBJ.`, 'unsupported')
}
