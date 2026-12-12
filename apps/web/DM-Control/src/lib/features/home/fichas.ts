// Ficha de amostra da landing (texto do SRD em português). Só uma prévia desfocada: a completa fica no DM-Control.
// As outras criaturas reaproveitam o corpo da ficha do dragão; só o nome e o tipo, que aparecem nítidos, mudam.
export type Ficha = {
	nome: string;
	tipo: string;
	topo: [string, string][];
	atributos: [string, number][];
	detalhes: [string, string][];
	tracos: [string, string][];
	acoes: [string, string][];
	lendarias?: { intro: string; itens: [string, string][] };
};

const mod = (n: number) => Math.floor((n - 10) / 2);
export const atributo = (n: number) => `${n} (${mod(n) >= 0 ? '+' : ''}${mod(n)})`;

export const dragaoVermelho: Ficha = {
	nome: 'Dragão Vermelho Adulto',
	tipo: 'Dragão enorme, caótico maligno',
	topo: [
		['Classe de Armadura', '19 (Armadura Natural)'],
		['Pontos de Vida', '256 (19d12 + 133)'],
		['Deslocamento', '40 pés, subida 40 pés, voo 80 pés']
	],
	atributos: [
		['FOR', 27],
		['DES', 10],
		['CON', 25],
		['INT', 16],
		['SAB', 13],
		['CAR', 21]
	],
	detalhes: [
		['Testes de Resistência', 'Destreza +6, Constituição +13, Sabedoria +7, Carisma +11'],
		['Perícias', 'Percepção +13, Furtividade +6'],
		['Imunidades a dano', 'fogo'],
		['Sentidos', 'Visão às cegas 18 m, Visão no escuro 36 m, Percepção passiva 23'],
		['Línguas', 'Comum, Dracônica'],
		['Desafio', '17 (18.000 XP)']
	],
	tracos: [
		[
			'Resistência Lendária (3/Dia).',
			'Se o dragão falhar em um teste de resistência, ele pode optar por ter sucesso em vez disso.'
		]
	],
	acoes: [
		[
			'Ataque Múltiplo.',
			'O dragão pode usar sua Presença Aterrorizante. Em seguida, ele realiza três ataques: um com sua mordida e dois com suas garras.'
		],
		[
			'Mordida.',
			'Ataque com Arma Corpo a Corpo: +14 para acertar, alcance 3 m, um alvo. Acerto: 19 (2d10 + 8) de dano perfurante mais 7 (2d6) de dano de fogo.'
		],
		[
			'Garra.',
			'Ataque com Arma Corpo a Corpo: +14 para acertar, alcance 1,5 m, um alvo. Acerto: 15 (2d6 + 8) de dano cortante.'
		],
		[
			'Cauda.',
			'Ataque com Arma Corpo a Corpo: +14 para acertar, alcance 4,5 m, um alvo. Acerto: 17 (2d8 + 8) de dano de impacto.'
		],
		[
			'Presença Aterrorizante.',
			'Cada criatura à escolha do dragão que estiver a até 36 metros dele e consciente de sua presença deve ser bem-sucedida em um teste de resistência de Sabedoria CD 19 ou ficará amedrontada por 1 minuto. Uma criatura pode repetir o teste no final de cada um de seus turnos, encerrando o efeito sobre si mesma em caso de sucesso. Se o teste for bem-sucedido ou o efeito terminar para ela, a criatura ficará imune à Presença Aterrorizante do dragão pelas próximas 24 horas.'
		],
		[
			'Sopro de Fogo (Recarga 5–6).',
			'O dragão expele fogo em um cone de 18 metros. Cada criatura nessa área deve fazer um teste de resistência de Destreza CD 21, sofrendo 63 (18d6) de dano de fogo em caso de falha, ou metade desse dano em caso de sucesso.'
		]
	],
	lendarias: {
		intro:
			'O Dragão Vermelho Adulto pode realizar 3 ações lendárias, escolhendo entre as opções abaixo. Apenas uma opção de ação lendária pode ser usada por vez e somente no final do turno de outra criatura. O dragão recupera as ações lendárias gastas no início do seu turno.',
		itens: [
			['Detectar.', 'O dragão faz um teste de Sabedoria (Percepção).'],
			['Ataque com a Cauda.', 'O dragão realiza um ataque com a cauda.'],
			[
				'Ataque de Asa (Custa 2 Ações).',
				'O dragão bate as asas. Cada criatura a até 3 metros do dragão deve ser bem-sucedida em um teste de resistência de Destreza CD 22 ou sofrerá 15 (2d6 + 8) de dano de impacto e será derrubada. O dragão pode então voar até metade de seu deslocamento de voo.'
			]
		]
	}
};

export const fichaDe = (nome: string, tipo: string): Ficha => ({ ...dragaoVermelho, nome, tipo });
