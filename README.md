<img src="client/public/logo.svg" width="72" alt="" />

# StreamX

End-to-end encrypted chat that scales across servers. Messages are sealed in the browser with
ML-KEM-768 (Kyber) and AES-GCM, using [our own Kyber implementation](docs/kyber.md), queued in Kafka, stored in Postgres and fanned out over Redis.

<img width="2087" alt="StreamX architecture" src="https://github.com/user-attachments/assets/223f06f0-ad49-4fe2-83f6-f8d840f4ca0a" />

The diagram shows the target design. Prometheus and Grafana aren't wired up yet, and files are
uploaded directly to storage rather than through Kafka.

## Run it

You need Docker.

```sh
cp .env.example .env
# set JWT_SECRET in .env to the output of: openssl rand -hex 32
docker compose up -d --build
```

| URL | What |
| --- | --- |
| http://localhost:4000 | The app |
| http://localhost:4000/console | Live console |
| http://localhost:3000/api | HTTP API, balanced over both servers |
| ws://localhost:3001 | WebSocket, balanced over both servers |

`docker compose --profile tools up -d` also starts Kafka UI on http://localhost:8082.

Postgres data lives in `~/data/postgresdata`. Set `POSTGRES_DATA` to move it.

## Live console

`/console` signs up two throwaway users, Ashutosh and Misa, plays a short chat between them and shows each message moving through the system: which
server took it, its Kafka partition and offset, who delivered it, and when it was stored. The Checks
tab runs the main flows against the live servers, Burst measures delivery times and Kyber benchmarks the
encryption in your browser.

It needs `TRACE_ENABLED=true`. Traces include who is talking to whom, so production turns them off.

## How a message travels

1. The browser encrypts one copy for the recipient and one for the sender.
2. A server checks it, writes it to Kafka and acknowledges it.
3. The server publishes it on Redis, and whichever server holds the recipient delivers it.
4. A consumer saves it to Postgres. Events that keep failing go to `dead_letter_topic`.

Private keys never leave the browser, so export a backup from Settings before switching devices.
Conversations with Jarvis, the assistant, are the exception to encryption, since the bot has to read them.

## Tests

```sh
tests/run.sh                                # Go unit tests, plus end-to-end tests against the running stack
cd client && npm install && npm test        # client tests, including the NIST vectors
cd client && npm run bench:kyber            # Kyber benchmarks
```

## Branches and deploys

`development` is where work lands. Merge it into `production` to release.

On the server, set `JWT_SECRET`, `CHAT_DOMAIN`, `API_DOMAIN` and `WS_DOMAIN` in `.env`, point the
three domains at it, then:

```sh
git checkout production && git pull
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build
```
