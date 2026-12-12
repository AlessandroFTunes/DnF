<script lang="ts">
	// Ilustrações geradas pela skill `ilustracao` (.claude/skills/ilustracao): não edite os SVGs, mude a cena.
	import dragao from '#lib/assets/criaturas/dragao-vermelho.svg?raw';
	import beholder from '#lib/assets/criaturas/beholder.svg?raw';
	import lich from '#lib/assets/criaturas/lich.svg?raw';
	import vampiro from '#lib/assets/criaturas/vampiro.svg?raw';
	import troll from '#lib/assets/criaturas/troll.svg?raw';
	import mimico from '#lib/assets/criaturas/mimico.svg?raw';
	import golem from '#lib/assets/criaturas/golem-de-pedra.svg?raw';
	import orc from '#lib/assets/criaturas/orc.svg?raw';
	import cubo from '#lib/assets/criaturas/cubo-gelatinoso.svg?raw';
	import sereia from '#lib/assets/criaturas/sereia.svg?raw';

	import HomeFicha from './HomeFicha.svelte';
	import { dragaoVermelho, fichaDe, type Ficha } from '../fichas';

	// Criaturas mais usadas pelos mestres. Clicar abre a prévia da ficha.
	const criaturas: { nome: string; nd: string; arte: string; hue: number; ficha: Ficha }[] = [
		{ nome: 'Dragão Vermelho', nd: 'ND 17', arte: dragao, hue: 0, ficha: dragaoVermelho },
		{ nome: 'Beholder', nd: 'ND 13', arte: beholder, hue: 280, ficha: fichaDe('Beholder', 'Aberração grande, leal maligno') },
		{ nome: 'Lich', nd: 'ND 21', arte: lich, hue: 200, ficha: fichaDe('Lich', 'Morto-vivo médio, qualquer tendência maligna') },
		{ nome: 'Vampiro', nd: 'ND 13', arte: vampiro, hue: 350, ficha: fichaDe('Vampiro', 'Morto-vivo médio (metamorfo), leal maligno') },
		{ nome: 'Troll', nd: 'ND 5', arte: troll, hue: 120, ficha: fichaDe('Troll', 'Gigante grande, caótico maligno') },
		{ nome: 'Mímico', nd: 'ND 2', arte: mimico, hue: 30, ficha: fichaDe('Mímico', 'Monstruosidade média (metamorfo), neutro') },
		{ nome: 'Golem de Pedra', nd: 'ND 10', arte: golem, hue: 35, ficha: fichaDe('Golem de Pedra', 'Constructo grande, imparcial') },
		{ nome: 'Orc', nd: 'ND 1/2', arte: orc, hue: 90, ficha: fichaDe('Orc', 'Humanoide médio (orc), caótico maligno') },
		{ nome: 'Cubo Gelatinoso', nd: 'ND 2', arte: cubo, hue: 160, ficha: fichaDe('Cubo Gelatinoso', 'Gosma grande, imparcial') },
		{ nome: 'Sereia', nd: 'ND 1/8', arte: sereia, hue: 180, ficha: fichaDe('Sereia', 'Humanoide médio (sereiano), neutro') }
	];

	let aberta = $state<Ficha | null>(null);
</script>



<section class="wrap">
	<h2>Em alta nas mesas</h2>
	<ol>
		{#each criaturas as c, i (c.nome)}
			<li class="lift" style:--h={c.hue}>
				<span class="rank" aria-hidden="true">{i + 1}</span>
				<button class="card" type="button" onclick={() => (aberta = c.ficha)}>
					<span class="art">{@html c.arte}</span>
					<strong>{c.nome}</strong>
					<small>{c.nd}</small>
				</button>
			</li>
		{/each}
	</ol>
</section>

{#if aberta}
	<HomeFicha ficha={aberta} onclose={() => (aberta = null)} />
{/if}

<style>
	.wrap {
		position: relative;
		z-index: 1;
		max-width: var(--maxw);
		margin: 0 auto;
		padding: 3rem 1.5rem 0;
	}

	h2 {
		margin: 0 0 1.2rem;
		font-size: clamp(1.4rem, 3vw, 1.8rem);
		font-weight: 700;
	}

	ol {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(9.5rem, 1fr));
		gap: 1.2rem 0.8rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	li {
		position: relative;
		display: flex;
		align-items: flex-end;
		padding-left: 2.2rem;
		border: 1px solid transparent;
		border-radius: 8px;
	}

	.rank {
		position: absolute;
		bottom: -0.4rem;
		left: -0.2rem;
		z-index: 1;
		font-size: 5rem;
		font-weight: 900;
		line-height: 1;
		letter-spacing: -0.08em;
		color: #000;
		-webkit-text-stroke: 3px rgb(255 255 255 / 0.85);
		pointer-events: none;
	}

	.card {
		position: relative;
		display: flex;
		flex: 1;
		flex-direction: column;
		align-items: center;
		justify-content: flex-end;
		gap: 0.15rem;
		aspect-ratio: 2 / 3;
		padding: 0.8rem 0.5rem;
		border-radius: 6px;
		border: none;
		background: linear-gradient(160deg, hsl(var(--h) 55% 32%), hsl(var(--h) 60% 9%) 80%);
		color: inherit;
		font: inherit;
		text-align: center;
		cursor: pointer;
	}

	/* O SVG pinta o papel em --papel e a tinta em --tinta: o tom do cartão. */
	.art {
		--papel: hsl(var(--h) 45% 86%);
		--tinta: hsl(var(--h) 55% 9%);
		display: block;
		width: 100%;
		margin-bottom: auto;
	}

	.art :global(svg) {
		display: block;
		width: 100%;
		height: auto;
	}

	strong {
		padding-left: 1.2rem;
		font-size: 0.85rem;
		line-height: 1.15;
		text-transform: uppercase;
	}

	small {
		padding-left: 1.2rem;
		font-size: 0.7rem;
		color: var(--gold-light);
	}
</style>
