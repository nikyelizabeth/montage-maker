/** Writes src/renderer/src/ui/tokens.css from src/shared/designTokens.ts. Run: npm run ui:tokens */
import { mkdirSync, writeFileSync } from 'node:fs'
import { tokensCss } from '../src/shared/designTokens'

mkdirSync('src/renderer/src/ui', { recursive: true })
writeFileSync('src/renderer/src/ui/tokens.css', tokensCss())
console.log('wrote src/renderer/src/ui/tokens.css')
