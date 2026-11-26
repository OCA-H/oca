import { ROUTES } from '@/app/(view)/common/helper/routes';

/** The page's fixed wording; the rest is edited in the admin panel (Directory → Find Your Batchmates). */
export const findBatchmatesContent = {
  crumb: [{ label: 'Directory' }, { label: 'Find Your Batchmates' }],
  signInToSearch: { label: 'Sign in to search', href: `${ROUTES.MEMBER_SIGNIN}?redirect=${encodeURIComponent(`${ROUTES.FIND_YOUR_BATCHMATES}#search`)}` },
  becomeMember: { label: 'Become a member', href: ROUTES.MEMBERSHIP },
  searchNow: { label: 'Search the directory', href: '#search' },
  updateDetails: { label: 'Update my details', href: ROUTES.PROFILE },
  updateEntry: { label: 'Keep my own entry current', href: ROUTES.PROFILE },
  writeSecretariat: 'Write to the Secretariat',
  /** Under the aside's links, for a signed-in member. */
  signedInAs: (name: string) => `You are signed in as ${name}. Every active member on the roll can be found here.`,
  form: {
    name: { label: 'Name', placeholder: 'First or last name' },
    batch: { label: 'Batch year', placeholder: 'e.g. 1995' },
    more: 'Add a city or profession',
    city: { label: 'City', placeholder: 'e.g. New Delhi' },
    profession: { label: 'Profession', placeholder: 'e.g. Architecture' },
    submit: 'Search the directory',
    searching: 'Searching…',
    clear: 'Clear search',
    noteChecking: 'Checking your sign-in…',
    noteSignedIn: (name: string) => `Searching as ${name}. Only name, batch, house and city are shown.`,
    emptyQuery: 'Enter a name or a batch year to search for.',
  },
  lock: {
    eyebrow: 'Members only',
    title: 'Sign in to search the directory',
    text: 'The directory of Columbans is open to members of the Association. Sign in and you will come straight back to this search.',
    signIn: 'Sign in to search',
    join: 'Not a member yet? Join the OCA',
  },
  result: {
    count: (shown: number, total: number) =>
      total === 1 ? '1 Columban found' : total > shown ? `Showing the first ${shown} of ${total} Columbans — add a batch or city to narrow it down` : `${total} Columbans found`,
    batch: (year: string) => `Batch of ${year}`,
    house: (house: string) => `${house} House`,
    noBatch: 'Batch not on record',
    emptyTitle: 'No Columbans match that search',
    emptyText: 'Try fewer words, just a surname, or drop the city. If you still cannot find someone, the Secretariat can help.',
    askSecretariat: 'Ask the Secretariat',
    subject: 'Find my batchmates: directory search',
  },
  shownLabel: 'Shown by default',
  hiddenLabel: 'Hidden until you switch them on',
};
