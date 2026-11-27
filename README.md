# Betz

O bolão de brincadeira da Netz. Valores em R$ fictício, sem dinheiro real.

- O admin monta o bolão de um jogo (quem contra quem), confere os pontos de cada palpite e publica.
- Cada pessoa cria a conta com nome e senha e preenche o questionário. Daí sai o card de atleta, com overall por esporte e geral.
- Para entrar no bolão, a pessoa paga a entrada (valor fixo, definido em **Configurações**) e preenche a **cartela**: um palpite por pergunta (vencedor, pódio, placar, perguntas criadas pelo admin…). Dá para editar ou sair até as cartelas fecharem.
- Os pontos de cada palpite saem do overall de quem joga: favorito vale pouco, zebra vale muito. O admin pode editar.
- Os palpites dos outros ficam escondidos até as cartelas fecharem.
- Em corrida, o admin adiciona perguntas prontas: **Top 5**, **Lanterna** e **Duelo** (quem chega na frente entre duas pessoas), com pontos pelo overall e resultado automático pela ordem de chegada. Também há modelos de tempo e diversão (tempo do vencedor, pace, faixa de tempo, vai caminhar, sprint final, fantasia, chefe x equipe), que o admin decide ao finalizar.
- O admin pode tirar qualquer pergunta ou opção da cartela enquanto ninguém tiver marcado.
- O admin lança o resultado, o sistema soma os pontos, divide o pote e ajusta o overall de quem jogou.
- Há dois rankings: apostadores (lucro) e atletas (overall geral ou por esporte).

## Regras do bolão

O pote é a soma das entradas. Quem faz mais pontos ganha:

| Colocação | Leva |
| --- | --- |
| 1º lugar | 80% do pote |
| 2º lugar | 15% do pote |
| Último lugar (lanterna) | 5% do pote, prêmio de consolação |

- **Pontos:** cada palpite certo soma os pontos daquela opção. Errar não tira ponto. Os pontos saem do overall de quem joga: quanto menor a chance de acontecer, mais vale. Fica entre 10 e 75, então a zebra vale mais, mas não decide o bolão sozinha. Ex.: overall 80 x 60, o favorito vale 11 e a zebra 27.
- **Empate:** quem empata ocupa as posições juntos e divide a soma dos prêmios delas. Ex.: dois empatados em 1º dividem 80% + 15%.
- **1º e 2º só para quem pontuou.** Se o 2º colocado fez 0 ponto, os 15% vão para o 1º.
- **Ninguém pontuou** ou só uma pessoa entrou: a entrada volta para todos.
- **Com 2 pessoas,** o 2º também é o último e leva 15% + 5%.
- **Pergunta anulada** pelo admin não soma ponto para ninguém. **Bolão cancelado** devolve todas as entradas.

Exemplo com 13 pessoas a R$ 20 (pote de R$ 260): o 1º leva R$ 208, o 2º R$ 39 e o lanterna R$ 13.

## Rodar no seu computador

```bash
npm install
npm run dev
```

Abra http://localhost:3000.

Sem as chaves do Supabase, o app salva tudo em `data/db.json`, o que é útil para testar. Esse arquivo fica fora do git.

## Colocar no ar (Supabase + Vercel)

### 1. Supabase

1. Crie o projeto em https://supabase.com.
2. Abra **SQL Editor**, cole o conteúdo de [`supabase/schema.sql`](supabase/schema.sql) e rode uma vez.
3. Em **Project Settings → API Keys**, copie:
   - a **Project URL**
   - a **secret key** (`sb_secret_...`). Atenção: é a secreta, não a publishable.

O app acessa o banco **só pelo servidor** com a chave secreta. As tabelas ficam com RLS ligado e sem políticas, então a chave pública não lê nada.

### 2. Vercel

1. Suba este repositório no GitHub.
2. Na Vercel, importe o repositório (framework: Next.js).
3. Em **Settings → Environment Variables**, cadastre:

| Variável | Valor |
| --- | --- |
| `SUPABASE_URL` | URL do projeto Supabase |
| `SUPABASE_SECRET_KEY` | chave secreta `sb_secret_...` |
| `ADMIN_USER` | nome de login do admin (ex.: `admin`) |
| `ADMIN_PASSWORD` | senha forte do admin |
| `SESSION_SECRET` | texto aleatório longo (gere com `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`) |

4. Faça o deploy. No primeiro acesso, o app cria sozinho as configurações e os 6 esportes padrão.

### 3. Primeiros passos

1. Entre com o usuário admin.
2. Passe o link do site para a galera (ou pré-cadastre o pessoal em **Atletas**).
3. Cada um cria a conta e preenche o perfil.
4. Em **Configurações**, defina o valor da entrada.
5. Em **Novo bolão**, monte o confronto, revise os pontos e publique.

## Segurança

- Senhas com hash scrypt e salt. Nunca ficam em texto puro.
- Sessão em cookie `httpOnly` assinado com HMAC, `secure` em produção.
- Login bloqueia por 15 minutos depois de 8 erros com o mesmo nome.
- Qualquer pessoa com o link consegue criar conta. O admin pode bloquear, excluir e resetar senhas.
- O admin não joga. Toda regra do bolão (prazo, entrada fixa, um palpite por pergunta) é validada no servidor.
- `.env.local` e `data/` estão no `.gitignore`. Nunca suba a chave secreta para o GitHub.

## Como o overall é calculado

O questionário (altura, peso, idade, treinos por semana, fôlego, força, coordenação e histórico em cada esporte) vira sete atributos: Velocidade, Resistência, Força, Técnica, Reflexo, Experiência e Altura. Cada esporte dá um peso para cada atributo; o admin ajusta isso em **Categorias**. Depois de cada jogo, quem ganha sobe de 1 a 3 pontos e quem perde desce, mais ainda quando é zebra. O admin pode fixar o overall de qualquer pessoa em **Atletas**.

O **overall geral** junta tudo: 40% do condicionamento físico (média de velocidade, resistência, força e reflexo) e 60% da média dos 3 melhores esportes da pessoa, mais 1 ponto por esporte a mais além do primeiro (até +4). **Academia** é uma categoria como as outras, então quem só treina musculação também soma no geral.

## Estrutura

- `src/lib/odds.ts`: chances de cada resultado (vencedor, placar, sets, gols, pódio, dupla exata), pontos e divisão do pote.
- `src/lib/overall.ts`: atributos, overall e relatório do olheiro.
- `src/lib/data.ts`: leitura, liquidação e estatísticas.
- `src/lib/db.ts`: camada de dados (Supabase ou JSON local).
- `src/app/actions.ts` e `src/app/admin/actions.ts`: ações do servidor.
