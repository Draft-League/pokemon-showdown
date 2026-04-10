const {BattleStream, Teams} = require('./dist/sim');

async function run() {
	const playerCount = Number(process.argv[2] || 6);
	const stream = new BattleStream();
	void stream.write(`>start ${JSON.stringify({formatid: 'gen9customgame'})}`);
	for (let i = 1; i <= playerCount; i++) {
		const team = Teams.pack([Teams.generate('gen9randombattle')[0]]);
		void stream.write(`>player p${i} ${JSON.stringify({name: `P${i}`, team})}`);
	}
	for (let i = 1; i <= playerCount; i++) {
		void stream.write(`>p${i} move 1`);
	}
	setTimeout(() => stream.writeEnd(), 300);
	for await (const chunk of stream) {
		if (chunk.startsWith('update\n')) {
			continue;
		}
	}
	console.log(`ok-${playerCount}`);
}

run().catch(error => {
	console.error(error);
	process.exit(1);
});
