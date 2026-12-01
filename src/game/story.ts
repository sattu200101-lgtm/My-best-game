import {
  BLACKWATER_POS,
  BORDERLANDS_FORT_POS,
  CAMP_POS,
  DUSTHAVEN_POS,
  GOLDEN_RANCH_POS,
  SILVER_PEAK_POS,
  SWAMP_CABIN_POS
} from './constants';
import { ChapterId, DialogueScript, EndingType, StoryState } from './types';

export function createInitialStoryState(): StoryState {
  return {
    chapter: 1,
    stepIndex: 0,
    title: 'Chapter 1: The Last Train',
    objective: 'Intercept Hargrove’s Midnight Express on the rails, board the armored vault car, and seize the railway ledger.',
    targetPos: [215, -12],
    progress: 0,
    goal: 1,
    ledgerClues: 0,
    sidedWithInnocents: null,
    ending: 'none',
    completedSideMissions: []
  };
}

export function getChapterIntroBanner(chapter: ChapterId): { title: string; subtitle: string } {
  switch (chapter) {
    case 1:
      return { title: 'CHAPTER I · THE LAST TRAIN', subtitle: '1898 — Somewhere along the Silver Peak Line' };
    case 2:
      return { title: 'CHAPTER II · THE HIDDEN CAMP', subtitle: 'Redwood Valley Sanctuary' };
    case 3:
      return { title: 'CHAPTER III · THE CITY OF GOLD', subtitle: 'Blackwater Ridge — Hargrove’s Empire' };
    case 4:
      return { title: 'CHAPTER IV · THE PRICE OF FREEDOM', subtitle: 'A Gang Divided' };
    case 5:
      return { title: 'CHAPTER V · THE FINAL FRONTIER', subtitle: 'Canyons of The Borderlands' };
    case 6:
      return { title: 'FINAL CHAPTER · A NEW BEGINNING', subtitle: 'Reckoning on the Western Horizon' };
  }
}

export const GANG_DIALOGUES: Record<string, (chapter: ChapterId, honor: number, clues: number) => DialogueScript> = {
  silas: (chapter, honor): DialogueScript => {
    if (chapter === 2) {
      return {
        speaker: 'Silas Blackwood',
        role: 'Gang Leader',
        lines: [
          {
            speaker: 'Silas Blackwood',
            text: 'We lost good blood on that train, Elias. Hargrove’s private guards were waiting for us. Somebody tipped him off.'
          },
          {
            speaker: 'Elias Carter',
            text: 'The ledger we pulled from the vault names two Blackwater magistrates and Sheriff Miller on Hargrove’s payroll.'
          },
          {
            speaker: 'Silas Blackwood',
            text: 'Then Blackwater Ridge is where we strike next. Bring venison or supplies to camp first, rest your horse, and ride east when you’re ready.',
            choices: [
              {
                label: 'We strike only Hargrove’s vaults—no innocent blood.',
                honorDelta: 12,
                trustDelta: { clara: 8, thomas: 6, silas: -4 },
                action: 'advance_to_ch3_prep'
              },
              {
                label: 'Burn every carriage that carries his name.',
                honorDelta: -12,
                trustDelta: { silas: 10, clara: -8 },
                action: 'advance_to_ch3_prep'
              }
            ]
          }
        ]
      };
    }
    if (chapter === 4) {
      return {
        speaker: 'Silas Blackwood',
        role: 'Gang Leader',
        lines: [
          {
            speaker: 'Silas Blackwood',
            text: 'Hargrove locked down the Golden Plains rail bridge with hostages inside the ranch house. I say we blow the bridge and let the sparks fall where they may.'
          },
          {
            speaker: 'Clara Hayes',
            text: 'Those are farmhands and children in that ranch, Silas! Have you lost your mind?'
          },
          {
            speaker: 'Silas Blackwood',
            text: 'Make your choice, Elias. Are you riding with the Blackwood Gang, or turning soft like a town preacher?',
            choices: [
              {
                label: 'Stand with Clara — Ride to Golden Plains and protect the ranch.',
                honorDelta: 25,
                trustDelta: { clara: 18, thomas: 12, samuel: 10, silas: -20 },
                action: 'ch4_side_innocents'
              },
              {
                label: 'Follow Silas — Attack Hargrove’s convoy without mercy.',
                honorDelta: -25,
                trustDelta: { silas: 18, clara: -18, samuel: -12 },
                action: 'ch4_side_silas'
              }
            ]
          }
        ]
      };
    }
    return {
      speaker: 'Silas Blackwood',
      role: 'Gang Leader',
      lines: [
        {
          speaker: 'Silas Blackwood',
          text: honor >= 0
            ? 'You still look at this frontier like there’s something left to save, Elias. Watch your back out there.'
            : 'That fire in your eyes—that’s what built this gang. Hargrove will choke on the smoke before winter.'
        }
      ]
    };
  },

  clara: (chapter, _honor, clues) => ({
    speaker: 'Clara Hayes',
    role: 'Field Doctor & Strategist',
    lines: [
      {
        speaker: 'Clara Hayes',
        text:
          chapter <= 2
            ? 'Keep your wounds clean and don’t neglect your horse, Elias. In this country, a lame mount is a death sentence.'
            : 'I patched Benjamin’s shoulder after the Blackwater shootout. He told me Margaret found something buried in Dead Man’s Swamp about your family’s deed.'
      },
      {
        speaker: 'Elias Carter',
        text:
          clues >= 2
            ? 'I’ve gathered enough proof of Hargrove’s forged deeds. When this ends, the whole territory will know what he did.'
            : 'Tell me where to look, Clara. I won’t rest until I know why Hargrove burned my father’s homestead.'
      }
    ]
  }),

  thomas: () => ({
    speaker: 'Thomas Reed',
    role: 'Veteran Gunslinger',
    lines: [
      {
        speaker: 'Thomas Reed',
        text: 'Breathe out before you pull the hammer, Elias. Dead Eye ain’t magic—it’s just stillness when the world goes loud.'
      },
      {
        speaker: 'Thomas Reed',
        text: 'If you’re riding into Dusthaven or The Borderlands, oil your carbine first. Dust jams a cylinder faster than fear.'
      }
    ]
  }),

  benjamin: () => ({
    speaker: 'Benjamin Cole',
    role: 'Former Railwayman',
    lines: [
      {
        speaker: 'Benjamin Cole',
        text: 'Hargrove runs that armored Pacific Express around the entire valley loop. Every time it passes Dusthaven, his payroll sits behind brass bolts.'
      },
      {
        speaker: 'Benjamin Cole',
        text: 'Upgrade our camp ammunition wagon when you have spare coin—I can hand-press cleaner cartridges for your repeater.'
      }
    ]
  }),

  samuel: () => ({
    speaker: 'Samuel Brooks',
    role: 'Young Scout',
    lines: [
      {
        speaker: 'Samuel Brooks',
        text: 'I spotted silver-horns up near Silver Peak and a sunken strongbox out in Dead Man’s Swamp. Careful of the wolves after sundown, Elias.'
      }
    ]
  }),

  margaret: (_chapter, _honor, clues) => ({
    speaker: 'Margaret Hayes',
    role: 'Informant',
    lines: [
      {
        speaker: 'Margaret Hayes',
        text:
          clues >= 2
            ? 'You’ve already uncovered the original Carter land grant and the railway bribe ledger. Take that truth to the final confrontation—you can bury Hargrove legally and permanently.'
            : 'You think your family died in an accidental fire in 1891? Search the sunken chest in Dead Man’s Swamp and the old Silver Peak mine shack. The truth is inked in Hargrove’s own hand.'
      }
    ],
    onCompleteAction: clues === 0 ? 'hint_secret_clues' : undefined
  })
};

export function getStrangerDialogue(id: string): DialogueScript {
  if (id === 'stranger_rancher') {
    return {
      speaker: 'Arthur Vance',
      role: 'Golden Plains Rancher',
      lines: [
        {
          speaker: 'Arthur Vance',
          text: 'Hargrove’s gunmen have been rustling cattle and threatening anyone who won’t sell their water rights. Would a riding man clear out those raiders?'
        },
        {
          speaker: 'Elias Carter',
          text: 'Keep your family indoors. I’ll handle the riders.',
          choices: [
            { label: 'Help the rancher for free (+Honor)', honorDelta: 15, action: 'side_ranch_aid' },
            { label: 'Demand $45 up front (-Honor)', honorDelta: -10, action: 'side_ranch_paid' }
          ]
        }
      ]
    };
  }

  return {
    speaker: 'Old Prospector',
    role: 'Silver Peak Hermit',
    lines: [
      {
        speaker: 'Old Prospector',
        text: 'Up in the snow drifts of Silver Peak, Hargrove hid a survey box proving he dynamited the Carter homestead back in ’91. Watch out for grizzlies!'
      }
    ]
  };
}

export function resolveEnding(story: StoryState, honor: number): {
  ending: EndingType;
  title: string;
  epilogue: string;
} {
  if (story.ledgerClues >= 2 && honor >= 15) {
    return {
      ending: 'secret',
      title: 'SECRET ENDING · THE TRUTH IN THE ASHES',
      epilogue:
        'With Hargrove’s original forged deeds and railway bribe ledgers published across Blackwater Ridge, federal marshals dismantled the Pacific Rail syndicate. Elias cleared his family’s name, saved Clara, Thomas, Samuel, and Benjamin, and rode north at dawn into a quiet valley where no bounty followed.'
    };
  }
  if (honor >= 0 && story.sidedWithInnocents !== false) {
    return {
      ending: 'good',
      title: 'GOOD ENDING · SUNRISE OVER REDWOOD VALLEY',
      epilogue:
        'Choosing mercy over blind vengeance, Elias held the canyon pass long enough for Clara, Samuel, and Thomas to escape the Pinkerton encirclement. Leaving his gunbelt on a pine stump overlooking Redwood Valley, Elias rode toward a peaceful new life as the frontier turned to 1899.'
    };
  }
  return {
    ending: 'bad',
    title: 'BAD ENDING · ASHES OF THE FRONTIER',
    epilogue:
      'Consumed by vengeance beside a fractured gang, Elias gunned down Hargrove’s inner guard in a burning canyon—but the crossfire claimed the very friends he swore to protect. Alone with a heavy price on his head, Elias vanished into the red dust of The Borderlands.'
  };
}

export const FAST_TRAVEL_POINTS: Array<{ id: string; name: string; pos: [number, number] }> = [
  { id: 'camp', name: 'Redwood Gang Camp', pos: CAMP_POS },
  { id: 'blackwater', name: 'Blackwater Ridge', pos: BLACKWATER_POS },
  { id: 'dusthaven', name: 'Dusthaven', pos: DUSTHAVEN_POS },
  { id: 'silver_peak', name: 'Silver Peak Mine', pos: SILVER_PEAK_POS },
  { id: 'golden_plains', name: 'Golden Plains Ranch', pos: GOLDEN_RANCH_POS },
  { id: 'swamp', name: "Dead Man's Swamp", pos: SWAMP_CABIN_POS },
  { id: 'borderlands', name: 'Borderlands Fort', pos: BORDERLANDS_FORT_POS }
];
