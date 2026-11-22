/**
 * Pixel size of an Image Studio export after turn + crop (source size when identity).
 * Pure; used for the stage caption (UIREVIEW-IMG-quick-edit M3).
 */
import { cropToPixels, type QuickEditStack } from '../../../../shared/imageQuickEdit'

export function editedOutputSize(
  source: { width: number; height: number },
  stack: QuickEditStack
): { width: number; height: number } {
  const sideways = stack.turn === 90 || stack.turn === 270
  const w = sideways ? source.height : source.width
  const h = sideways ? source.width : source.height
  const px = cropToPixels(stack.crop, w, h)
  return { width: px.width, height: px.height }
}
