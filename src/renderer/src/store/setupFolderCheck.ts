import { useEffect, useState } from 'react'
import type { FolderCheck } from '../../../shared/setup'

export function useFolderCheck(dir: string | null): FolderCheck | null {
  const [check, setCheck] = useState<FolderCheck | null>(null)
  useEffect(() => {
    let live = true
    setCheck(null)
    if (dir) void window.api.setup.checkFolder(dir).then((c) => live && setCheck(c))
    return () => {
      live = false
    }
  }, [dir])
  return check
}
