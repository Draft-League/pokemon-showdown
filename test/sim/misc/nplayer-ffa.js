'use strict';

const assert = require('./../../assert');
const Sim = require('./../../../dist/sim');

// Mirrors the runtime format built by draft-league's battle-worker.cjs for 3+ players.
function createFreeForAll(playerCount) {
	const format = {
		...Sim.Dex.formats.get('gen9customgame'),
		id: 'gen9ffacustomruntime',
		name: '[Gen 9] Free-For-All Custom Game (Runtime)',
		gameType: 'freeforall',
		playerCount,
	};
	const options = { format, seed: 'gen5,99176924e1c86af0', strictChoices: true };
	for (let i = 1; i <= playerCount; i++) {
		options[`p${i}`] = {
			name: `P${i}`,
			team: [{ species: 'Snorlax', ability: 'thickfat', moves: ['seismictoss', 'splash'] }],
		};
	}
	const created = new Sim.Battle(options);
	if (created.requestState === 'teampreview') created.makeChoices(...Array(playerCount).fill('default'));
	return created;
}

// The seat encoding draft-league's C# and frontend send: same-parity seats are negative,
// magnitude is the seat's index within its half.
function targetLocFor(sourceSeat, targetSeat) {
	const magnitude = Math.floor((targetSeat - 1) / 2) + 1;
	return (sourceSeat % 2) === (targetSeat % 2) ? -magnitude : magnitude;
}

function choicesFor(playerCount, sourceSeat, sourceChoice) {
	const choices = [];
	for (let i = 1; i <= playerCount; i++) {
		choices.push(i === sourceSeat ? sourceChoice : 'move splash');
	}
	return choices;
}

let battle;

describe('N-player free-for-all', () => {
	afterEach(() => {
		if (battle) battle.destroy();
		battle = null;
	});

	for (const playerCount of [7, 8]) {
		it(`should hit the chosen seat for every source/target pair with ${playerCount} players`, () => {
			for (let source = 1; source <= playerCount; source++) {
				for (let target = 1; target <= playerCount; target++) {
					if (source === target) continue;
					battle = createFreeForAll(playerCount);
					const loc = targetLocFor(source, target);
					const sourcePokemon = battle.sides[source - 1].active[0];
					const targetPokemon = battle.sides[target - 1].active[0];
					assert.equal(sourcePokemon.getLocOf(targetPokemon), loc, `p${source} -> p${target} loc`);

					const hpBefore = battle.sides.map(side => side.active[0].hp);
					battle.makeChoices(...choicesFor(playerCount, source, `move seismictoss ${loc > 0 ? '+' : ''}${loc}`));
					const damaged = battle.sides
						.map((side, i) => (side.active[0].hp < hpBefore[i] ? i + 1 : null))
						.filter(seat => seat !== null);
					assert.deepEqual(damaged, [target], `p${source} targeting p${target} (loc ${loc})`);
					battle.destroy();
					battle = null;
				}
			}
		});
	}

	it(`should reject target locations past the last seat instead of crashing`, () => {
		battle = createFreeForAll(7);
		// p1's foe half is p2/p4/p6, so +4 points at a p8 that doesn't exist.
		for (const loc of ['+4', '+99', '-5', '-99']) {
			assert.throws(
				() => battle.makeChoices(...choicesFor(7, 1, `move seismictoss ${loc}`)),
				/\[Invalid choice\] Can't move: Invalid target/,
				`loc ${loc}`
			);
		}
		// The battle is still healthy after the rejected choices.
		battle.makeChoices(...choicesFor(7, 1, 'move seismictoss +3'));
		const p6 = battle.sides[5].active[0];
		assert(p6.hp < p6.maxhp, `p6 should have taken damage`);
	});
});
