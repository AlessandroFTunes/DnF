<script lang="ts">
	import { resolve } from '$app/paths';
	import { atributo, type Ficha } from '../fichas';
	import '../animation/ficha.css';

	let { ficha, onclose }: { ficha: Ficha; onclose: () => void } = $props();

	// Abre como modal ao entrar na tela; Esc ou clique fora fecham.
	const abrir = (el: HTMLDialogElement) => el.showModal();
</script>

<dialog
	class="ficha-abre"
	aria-label={ficha.nome}
	{@attach abrir}
	{onclose}
	onclick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
>
	<article>
		<header>
			<h3>{ficha.nome}</h3>
			<em>{ficha.tipo}</em>
		</header>

		<!-- Prévia: a ficha aparece desfocada; a completa fica no DM-Control. -->
		<div class="corpo" aria-hidden="true" inert>
			<hr />
			{#each ficha.topo as [rotulo, valor] (rotulo)}
				<p><b>{rotulo}</b> {valor}</p>
			{/each}
			<hr />
			<dl>
				{#each ficha.atributos as [nome, valor] (nome)}
					<div>
						<dt>{nome}</dt>
						<dd>{atributo(valor)}</dd>
					</div>
				{/each}
			</dl>
			<hr />
			{#each ficha.detalhes as [rotulo, valor] (rotulo)}
				<p><b>{rotulo}</b> {valor}</p>
			{/each}
			<hr />
			{#each ficha.tracos as [nome, texto] (nome)}
				<p><b><i>{nome}</i></b> {texto}</p>
			{/each}
			<h4>Ações</h4>
			{#each ficha.acoes as [nome, texto] (nome)}
				<p><b><i>{nome}</i></b> {texto}</p>
			{/each}
			{#if ficha.lendarias}
				<h4>Ações Lendárias</h4>
				<p>{ficha.lendarias.intro}</p>
				{#each ficha.lendarias.itens as [nome, texto] (nome)}
					<p><b>{nome}</b> {texto}</p>
				{/each}
			{/if}
		</div>

		<div class="chamada">
			<a class="lift" href={resolve('/login')}>Veja mais no DM-Control</a>
		</div>
		<button class="fechar" type="button" aria-label="Fechar" onclick={onclose}>×</button>
	</article>
</dialog>

<style>
	dialog {
		max-width: min(30rem, calc(100vw - 2rem));
		max-height: calc(100dvh - 2rem);
		padding: 0;
		border: none;
		border-radius: 6px;
		background: none;
		overflow: hidden;
	}

	dialog::backdrop {
		background: rgb(2 3 10 / 0.6);
		backdrop-filter: blur(6px);
	}

	article {
		position: relative;
		max-height: calc(100dvh - 2rem);
		padding: 1rem 1.1rem 1.2rem;
		overflow: hidden;
		background: #fdf1dc;
		box-shadow: 0 0 0 3px #e69a28 inset;
		color: #1b1b1b;
		font-family: Georgia, 'Times New Roman', serif;
		font-size: 0.82rem;
		line-height: 1.35;
	}

	h3 {
		margin: 0;
		color: #7a200d;
		font-size: 1.5rem;
		font-variant: small-caps;
	}

	header em {
		font-size: 0.8rem;
	}

	.corpo {
		filter: blur(3.5px);
		user-select: none;
		mask-image: linear-gradient(#000 55%, transparent);
	}

	hr {
		height: 4px;
		margin: 0.45rem 0;
		border: none;
		background: linear-gradient(90deg, #922610, #922610 60%, transparent);
	}

	p {
		margin: 0.2rem 0;
	}

	b {
		color: #7a200d;
	}

	dl {
		display: grid;
		grid-template-columns: repeat(6, 1fr);
		margin: 0;
		text-align: center;
	}

	dt {
		color: #7a200d;
		font-weight: 700;
	}

	dd {
		margin: 0;
	}

	h4 {
		margin: 0.6rem 0 0.25rem;
		border-bottom: 1px solid #7a200d;
		color: #7a200d;
		font-size: 1.05rem;
		font-weight: 400;
		font-variant: small-caps;
	}

	.chamada {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
		padding-top: 4rem;
	}

	.chamada a {
		padding: 0.75rem 1.3rem;
		border: 1px solid transparent;
		border-radius: 6px;
		background: var(--gold, #f5c542);
		box-shadow: 0 6px 24px rgb(0 0 0 / 0.35);
		color: var(--on-gold, #2a1d00);
		font-family: var(--font-body, system-ui, sans-serif);
		font-size: 0.95rem;
		font-weight: 800;
		text-decoration: none;
	}

	.fechar {
		position: absolute;
		top: 0.4rem;
		right: 0.5rem;
		width: 2rem;
		height: 2rem;
		border: none;
		background: none;
		color: #7a200d;
		font-size: 1.5rem;
		line-height: 1;
		cursor: pointer;
	}
</style>
