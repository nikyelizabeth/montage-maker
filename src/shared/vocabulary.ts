// Zero-shot tag vocabulary (AI plan E2b-1): plain English words a CLIP image vector is compared against. The text
// vectors are made from `promptFor(word)` and cached per model version. Changing this list changes the tags, so
// `VOCABULARY_VERSION` goes up with it (items are then tagged again).
export const VOCABULARY_VERSION = 1

export const VOCABULARY: readonly string[] = [
  // people and activities
  'person', 'people', 'crowd', 'child', 'baby', 'family', 'portrait', 'selfie', 'couple', 'wedding', 'party', 'dancing', 'singing', 'concert', 'audience',
  'sport', 'football', 'soccer', 'basketball', 'tennis', 'running', 'cycling', 'swimming', 'skiing', 'snowboarding', 'surfing', 'hiking', 'climbing', 'fishing', 'camping',
  'yoga', 'gym', 'cooking', 'eating', 'drinking', 'meeting', 'presentation', 'classroom', 'graduation', 'birthday', 'holiday', 'christmas', 'festival', 'parade', 'ceremony',
  // animals
  'dog', 'cat', 'horse', 'cow', 'sheep', 'bird', 'duck', 'fish', 'butterfly', 'insect', 'rabbit', 'deer', 'bear', 'monkey', 'elephant',
  'lion', 'tiger', 'whale', 'dolphin', 'snake', 'zoo', 'pet', 'wildlife',
  // nature and weather
  'sky', 'clouds', 'sunset', 'sunrise', 'night sky', 'stars', 'moon', 'sun', 'rainbow', 'rain', 'snow', 'fog', 'storm', 'lightning', 'wind',
  'mountain', 'hill', 'valley', 'forest', 'trees', 'flowers', 'garden', 'grass', 'field', 'farm', 'desert', 'beach', 'sea', 'ocean', 'waves',
  'lake', 'river', 'waterfall', 'pond', 'island', 'cliff', 'cave', 'rocks', 'sand', 'ice', 'glacier', 'volcano', 'autumn leaves', 'countryside', 'landscape',
  // places and buildings
  'city', 'street', 'road', 'highway', 'bridge', 'tunnel', 'skyline', 'skyscraper', 'building', 'house', 'apartment', 'church', 'castle', 'temple', 'monument',
  'museum', 'market', 'shop', 'restaurant', 'cafe', 'bar', 'hotel', 'kitchen', 'bedroom', 'bathroom', 'living room', 'office', 'school', 'hospital', 'library',
  'stadium', 'playground', 'park', 'square', 'harbour', 'port', 'airport', 'train station', 'railway', 'village', 'old town', 'ruins', 'factory', 'construction site', 'garage',
  // vehicles
  'car', 'truck', 'bus', 'train', 'tram', 'bicycle', 'motorcycle', 'boat', 'ship', 'sailboat', 'airplane', 'helicopter', 'drone view', 'tractor', 'race car',
  // food and objects
  'food', 'meal', 'cake', 'bread', 'fruit', 'vegetables', 'coffee', 'wine', 'beer', 'pizza', 'barbecue', 'table', 'chair', 'bed', 'window',
  'door', 'stairs', 'mirror', 'lamp', 'candle', 'fire', 'fireworks', 'smoke', 'water', 'mud', 'flag', 'sign', 'text', 'screen', 'computer',
  'phone', 'camera', 'television', 'book', 'paper', 'painting', 'sculpture', 'toy', 'gift', 'clothes', 'shoes', 'jewellery', 'tools', 'machine', 'musical instrument',
  'guitar', 'piano', 'drums', 'microphone', 'stage', 'costume', 'balloon', 'tent', 'backpack', 'map',
  // look and style
  'indoors', 'outdoors', 'daytime', 'night', 'dusk', 'dark scene', 'bright scene', 'sunny', 'cloudy', 'colourful', 'black and white', 'silhouette', 'reflection', 'shadow', 'close-up',
  'macro', 'wide shot', 'aerial view', 'underwater', 'panorama', 'long exposure', 'blurry photo', 'screenshot', 'document', 'drawing', 'diagram', 'logo', 'pattern', 'texture', 'abstract',
  'minimal', 'symmetry', 'horizon', 'golden hour', 'neon lights', 'city lights', 'traffic', 'empty scene', 'crowded scene', 'action', 'motion', 'slow motion', 'timelapse', 'travel', 'adventure'
]

/** The text CLIP is given for a word. */
export const promptFor = (word: string): string => `a photo of ${word}`
