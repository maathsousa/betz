# Betz

A casa de apostas de brincadeira da Netz. Valores em R$ fictício, sem dinheiro real.

- O admin monta os jogos (quem contra quem), confere as odds e publica.
- Cada pessoa cria a conta com nome e senha e preenche o questionário. Daí sai o card de atleta com overall por esporte.
- As odds saem da diferença de overall, e o admin pode editar. Depois de publicadas, mexem até 15% conforme o volume apostado.
- O admin pode criar mercados próprios em cada jogo (ex.: "Quem faz o melhor pace?"), com as opções que quiser ou com os competidores do jogo.
- Dá para fazer uma combinada: juntar opções de mercados diferentes do mesmo jogo (ex.: quem vence + quem faz o melhor pace). Uma opção por mercado.
- As apostas fecham no horário definido pelo admin. Ele lança o resultado, o sistema divide o pote e ajusta o overall de quem jogou.
- Há dois rankings: apostadores (lucro) e atletas (overall geral ou por esporte).

## Como o prêmio é pago (pote)

Cada jogo tem um pote: a soma de tudo o que foi apostado nele. No fim, o pote é dividido entre os bilhetes que acertaram tudo, na proporção **valor apostado x odd**. A odd não multiplica o dinheiro: ela define o tamanho da fatia, então acertar algo difícil (ou uma combinada) vale uma fatia maior.

Exemplo: quatro pessoas apostam R$ 50 (pote de R$ 200). A acerta uma combinada com odd 3,39 (peso 169,5) e B acerta uma simples com odd 1,84 (peso 92). A leva R$ 129,58 e B leva R$ 70,42. Quem errou não recebe.

- Se ninguém acertar, todo mundo recebe o valor de volta.
- Mercado anulado pelo admin não conta no bilhete. Se todas as escolhas do bilhete forem anuladas, o valor volta.
- O cupom mostra "leva até": o prêmio se só dividir com quem certamente acerta junto. Esse valor cai se mais gente acertar.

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
4. Em **Novo jogo**, monte o confronto, revise as odds e publique.

## Segurança

- Senhas com hash scrypt e salt. Nunca ficam em texto puro.
- Sessão em cookie `httpOnly` assinado com HMAC, `secure` em produção.
- Login bloqueia por 15 minutos depois de 8 erros com o mesmo nome.
- Qualquer pessoa com o link consegue criar conta. O admin pode bloquear, excluir e resetar senhas.
- O admin não aposta. Toda regra de aposta (prazo, limites, uma odd por jogo na múltipla) é validada no servidor.
- `.env.local` e `data/` estão no `.gitignore`. Nunca suba a chave secreta para o GitHub.

## Como o overall é calculado

O questionário (altura, peso, idade, treinos por semana, fôlego, força, coordenação e histórico em cada esporte) vira sete atributos: Velocidade, Resistência, Força, Técnica, Reflexo, Experiência e Altura. Cada esporte dá um peso para cada atributo; o admin ajusta isso em **Categorias**. Depois de cada jogo, quem ganha sobe de 1 a 3 pontos e quem perde desce, mais ainda quando é zebra. O admin pode fixar o overall de qualquer pessoa em **Atletas**.

O **overall geral** junta tudo: 40% do condicionamento físico (média de velocidade, resistência, força e reflexo) e 60% da média dos 3 melhores esportes da pessoa, mais 1 ponto por esporte a mais além do primeiro (até +4). **Academia** é uma categoria como as outras, então quem só treina musculação também soma no geral.

## Estrutura

- `src/lib/odds.ts`: motor de odds (vencedor, placar exato, sets, gols, pódio e dupla exata).
- `src/lib/overall.ts`: atributos, overall e relatório do olheiro.
- `src/lib/data.ts`: leitura, liquidação e estatísticas.
- `src/lib/db.ts`: camada de dados (Supabase ou JSON local).
- `src/app/actions.ts` e `src/app/admin/actions.ts`: ações do servidor.
