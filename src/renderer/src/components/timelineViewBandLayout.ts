import { ADD_ROW_H, GROUP_HEADER_H, GROUP_SUMMARY_H, bottomLayout } from '../../../shared/timelineLayout'

const MUSIC_H = 28
const TEXT_H = 22

const OV_ROWS = 3
const TEXT_ROWS = 5

export type EmptyBottomGroups = { music: boolean; overlays: boolean; text: boolean }

export type TimelineBandLayout = {
  emptyGroup: EmptyBottomGroups
  anyEmptyGroup: boolean
  addRowH: number
  groupHdrs: number
  musicBodyH: number
  room: number
  ovShown: number
  ovH: number
  roomRows: number
  bandRows: number
  bandH: number
  bottomH: number
}

/** Bottom music / overlays / text band sizes from the current view height (keeps TimelineView lean). */
export function computeTimelineBandLayout(input: {
  viewH: number
  headerH: number
  shownRowCount: number
  rowH: number
  textRowCount: number
  ovRowCount: number
  musicCount: number
  musicOpen: boolean
  ovOpen: boolean
  textOpen: boolean
  songLanes: boolean
  editable: boolean
}): TimelineBandLayout {
  const emptyGroup: EmptyBottomGroups = {
    music: input.musicCount === 0 || input.songLanes,
    overlays: input.ovRowCount === 0,
    text: input.textRowCount === 0
  }
  const anyEmptyGroup = emptyGroup.music || emptyGroup.overlays || emptyGroup.text
  const addRowH = anyEmptyGroup && input.editable ? ADD_ROW_H : 0
  const groupHdrs = [emptyGroup.music, emptyGroup.overlays, emptyGroup.text].filter((e) => !e).length
  const musicBodyH = emptyGroup.music ? 0 : input.musicOpen ? MUSIC_H : GROUP_SUMMARY_H
  const room = Math.max(
    0,
    Math.floor((input.viewH - input.headerH - groupHdrs * GROUP_HEADER_H - addRowH - musicBodyH - 4 - Math.min(input.shownRowCount, 2) * input.rowH) / TEXT_H)
  )
  const ovShown = input.ovOpen ? Math.min(input.ovRowCount, OV_ROWS, Math.max(1, input.textRowCount ? room - 1 : room)) : 0
  const ovH = input.ovOpen ? (ovShown ? ovShown * TEXT_H + 2 : 0) : input.ovRowCount ? GROUP_SUMMARY_H : 0
  const roomRows = room - ovShown
  const bandRows = input.textOpen ? Math.min(input.textRowCount, TEXT_ROWS, Math.max(1, roomRows)) : 0
  const bandH = input.textOpen ? (bandRows ? bandRows * TEXT_H + 2 : 0) : input.textRowCount ? GROUP_SUMMARY_H : 0
  const bottomH = bottomLayout(0, { music: musicBodyH, overlays: ovH, text: bandH }, emptyGroup, addRowH).total
  return { emptyGroup, anyEmptyGroup, addRowH, groupHdrs, musicBodyH, room, ovShown, ovH, roomRows, bandRows, bandH, bottomH }
}
