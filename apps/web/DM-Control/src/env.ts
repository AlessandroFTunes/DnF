import { defineEnvVars } from '@sveltejs/kit/env';

export const variables = defineEnvVars({
	API_URL: { description: 'The DnF API URL, e.g. `https://dnf.developale.com`.' },
	GOOGLE_CLIENT_ID: {
		description: 'Client ID OAuth "Aplicativo da Web" do Google. Vazio = botão do Google desligado.',
		schema: (value) => value || undefined
	},
	GOOGLE_CLIENT_SECRET: {
		description: 'Chave secreta do mesmo client ID. Só o servidor a usa, para trocar o código pelo ID token.',
		schema: (value) => value || undefined
	},
	ORIGIN: {
		description: 'The app origin (base URL), e.g. `http://localhost:5173`. Optional.',
		schema: (value) => value || undefined
	}
});
