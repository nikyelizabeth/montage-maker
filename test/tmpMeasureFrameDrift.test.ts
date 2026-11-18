import { test } from 'node:test'
import { frameAt } from '../src/shared/transport'

test('measure old float seek (k / 29.97) against the rational frame grid', () => {
  let bad = 0
  let first = -1
  for (let k = 0; k < 1200000; k++) {
    const oldSeek = k / 29.97 // what the old step() seeked to
    const onRational = Math.floor((oldSeek * 30000) / 1001 + 1e-6) // rational frame of that time
    if (onRational !== k) {
      bad++
      if (first < 0) first = k
    }
  }
  console.log(`MEASURE old float seek: frames off the rational grid=${bad} first=${first} (of 1200000)`)
  void frameAt
})
