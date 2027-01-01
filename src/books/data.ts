export const BOOK_PATH = '/books/vaazhkai';
export const READ_PATH = BOOK_PATH + '/read';
export const TITLE = 'THE PURPOSE OF வாழ்க்கை';
export const SUBTITLE = 'Understand life before you spend it.';
export const FRONT = '/books/vaazhkai-front.webp';
export const BACK = '/books/vaazhkai-back.webp';

export const chapters = [
  [
    "Introduction",
    7
  ],
  [
    "What Is Life, Actually?",
    9
  ],
  [
    "The Person Behind Your Identity",
    17
  ],
  [
    "Finding Your Purpose in a World Full of Expectations",
    24
  ],
  [
    "The Matrix You Never Realised You Were In",
    31
  ],
  [
    "The Performance of Success",
    38
  ],
  [
    "The Pursuit of More: Pleasure, Desire and Satisfaction",
    44
  ],
  [
    "The Mind Between Reality and Perception",
    52
  ],
  [
    "Stress, Emotions and the Art of Emotional Balance",
    60
  ],
  [
    "Suffering, Failure and the Courage to Begin Again",
    69
  ],
  [
    "Love, Relationships and the Cost of Sacrifice",
    77
  ],
  [
    "The Time Paradox — Building a Life Without Forgetting to Live",
    87
  ],
  [
    "Becoming the Architect of Your Own Life",
    93
  ],
  [
    "Epilogue",
    104
  ],
  [
    "Practical exercises",
    106
  ],
  [
    "Research notes",
    110
  ],
  [
    "Your remarks",
    113
  ],
  [
    "About the author",
    114
  ]
] as const;

// Deliberately not the author's manuscript: a safe, clearly labelled design preview.
export const demoPages = [
  {title:'The digital reading room', text:'This is an interactive preview of the first book experience. The original manuscript remains private until the author approves publication. The paper texture, typography, page-turning and reader tools can all be tested here.'},
  {title:'A note to the reader', text:'Take a moment to explore the reader. Turn the page using the outer corners, the arrow keys, or a swipe on a touch screen. You can open the contents, bookmark a page, or choose a quieter reading theme.'},
  {title:'The opening chapter', text:'This demonstration page is not an excerpt from the book. In the published edition, the original printed page, chapter artwork and layout will appear here. The text reading mode will provide a larger, accessible alternative.'},
  {title:'Make time to read', text:'A book is a space to pause. This sample layout shows how the digital experience balances a comfortable reading area with the dimensions of a physical book. Try the paper setting or switch to night reading.'},
  {title:'Return to your place', text:'Your progress is remembered in this browser. Try closing the reader and returning later. Your bookmarks remain available so you can revisit the pages that matter to you.'},
  {title:'The final page', text:'You have reached the end of the design preview. Close the book to test its final animation and review experience. Feedback entered in preview mode is stored locally and never published.'},
];
