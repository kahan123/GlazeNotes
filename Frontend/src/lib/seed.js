/** What a new visitor finds on the shelf. Ordinary notes, so search has something real to find. */
const days = (n) => new Date(Date.now() - n * 864e5 - 36e5 * (n % 5)).toISOString();
const id = (n) => n.toString(16).padStart(24, '0');
const F = { study: id(1), kitchen: id(2), work: id(3), life: id(4) };
const li = (...a) => `<ul>${a.map((x) => `<li><p>${x}</p></li>`).join('')}</ul>`;
const p = (...a) => a.map((x) => `<p>${x}</p>`).join('');
const h = (x) => `<h2>${x}</h2>`;

const N = [
  ['Pour-over for two', F.kitchen, 0, ['coffee', 'recipe'], true, p('Use 30 g of coffee and 500 g of water just off the boil. The grind should feel like coarse sand.') + h('Pours') + li('Bloom with 60 g of water for 45 seconds.', 'Pour to 300 g by 1:15, in slow circles.', 'Pour to 500 g by 1:45 and let it drain.') + p('It should finish around 3:15. If it runs past four minutes, grind coarser. Sour means the water was too cool.')],
  ['Transactions on one page', F.study, 1, ['dbms', 'exam'], true, p('A transaction is a group of reads and writes that must happen completely or not at all.') + h('ACID') + li('Atomicity: all of it or none of it. The undo log takes care of this.', 'Consistency: every constraint holds before and after.', 'Isolation: running together looks like running one at a time.', 'Durability: once committed, a crash cannot lose it. The redo log takes care of this.') + h('Isolation levels') + p('Read committed stops dirty reads. Repeatable read stops a row changing between two reads. Serializable stops phantoms as well, and costs the most.', 'Two-phase locking gives serializable schedules but can deadlock. Revise the wait-for graph before Friday.')],
  ['Leg day, week three', F.life, 2, ['training'], false, li('Squats: 4 sets of 6 at 70 kg. The last set was slow but clean.', 'Romanian deadlifts: 3 sets of 10 at 60 kg.', 'Walking lunges: 2 lengths of the hall.') + p('My left knee felt better after ten minutes on the bike first. Add 2.5 kg next week only if all six reps move well.', 'Eat something with protein within the hour. Sleep before midnight.')],
  ['Why did it render?', F.work, 3, ['react', 'performance'], false, p('A component renders when its state changes, its parent renders, or a context it reads changes. Props changing is not a cause by itself.') + h('What actually helped') + li('Move state down to the component that uses it.', 'Pass slow children in as children, so they keep their identity.', 'Split one big context into two: values that change often, and values that don’t.') + p('Memo only pays off when the props are stable. An inline object breaks it every time. Measure in the profiler before and after.')],
  ['Goa in January', F.life, 5, ['travel'], false, p('Four days, two friends, one scooter each. The overnight train from Rajkot is cheaper than flying and saves a night of hotel.') + li('Book the train sixty days ahead.', 'Stay in the south: Palolem is quieter than Baga.', 'Carry cash, a driving licence and sunscreen.') + p('Budget is 9,000 rupees each, without shopping. Butterfly Beach is only reachable by boat, so go early.')],
  ['Dijkstra, explained to myself', F.study, 6, ['algorithms', 'graphs'], false, p('Always settle the closest unsettled node. Once a node is settled, no shorter path to it can appear, because every other route is already longer.') + p('With a binary heap it runs in O((V + E) log V). It breaks with negative edges, because a settled node could still get cheaper. Use Bellman-Ford there.', 'Solve three shortest-path problems by hand before the test.')],
  ['Launch checklist', F.work, 8, ['launch', 'tasks'], false, h('Before') + li('Test sign-up on a phone with a slow connection.', 'Write the empty states. Nobody arrives with data.', 'Set up an uptime check and a way to roll back.') + h('On the day') + li('Ship in the morning, not on a Friday.', 'Ask five people to use it while I watch and say nothing.') + p('Decide in the meeting who answers messages during the first two hours.')],
  ['Where the money goes', F.life, 10, ['budget'], false, p('Rent and food are fixed. Everything else is a choice.') + li('Rent: 6,500', 'Food: 4,000', 'Travel: 1,200', 'Subscriptions: 780, which is two more than I use') + p('Cancel one subscription this month. Move 1,500 into savings on the day the stipend arrives, not at the end of the month.')],
  ['Dal that tastes like home', F.kitchen, 12, ['recipe'], false, p('Wash 200 g of toor dal until the water runs clear. Pressure cook with turmeric and salt for four whistles.') + p('Heat ghee, then add mustard seeds, cumin, dried chilli, curry leaves and a pinch of asafoetida. Pour it over the dal while it still crackles.', 'A spoon of jaggery and half a lemon at the end make it Gujarati.')],
  ['Books to finish this winter', null, 15, ['reading'], false, li('Designing Data-Intensive Applications, from chapter 7', 'The Design of Everyday Things', 'Malgudi Days, again') + p('Read twenty pages before opening the laptop. Write one line about each chapter, or it doesn’t count.')],
  ['Ideas for the next project', null, 18, ['ideas'], false, p('Something small enough to finish in a month and useful to more than one person.') + li('A bill splitter that settles a whole trip in the fewest payments.', 'A map of which bus actually turns up.', 'Flashcards that write themselves from lecture notes.') + p('Pick the one I would use myself next week.')],
];

export const seed = () => ({
  folders: [
    { _id: F.study, name: 'Study', color: '#2B50D8' }, { _id: F.kitchen, name: 'Kitchen', color: '#E4572E' },
    { _id: F.work, name: 'Projects', color: '#3E9C7C' }, { _id: F.life, name: 'Life', color: '#A3264B' },
  ],
  notes: N.map(([title, folder, ago, tags, isPinned, content], i) => ({
    _id: id(100 + i), title, folder, tags, isPinned, isPublic: false, content,
    contentPreview: content.replace(/<\/(p|li|h2)>/g, ' ').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim().slice(0, 220), createdAt: days(ago + 3), updatedAt: days(ago),
  })),
  chats: {},
});
