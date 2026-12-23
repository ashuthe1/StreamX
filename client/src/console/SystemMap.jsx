import React from 'react';
import { Box } from '@chakra-ui/react';

const color = name => `var(--chakra-colors-${name})`;

const NODES = {
  left: { x: 110, y: 150 },
  right: { x: 530, y: 150 },
  redis: { x: 320, y: 60 },
  kafka: { x: 320, y: 172 },
  postgres: { x: 320, y: 268 },
};
const WIDTH = 124;
const HEIGHT = 52;

function Node({ id, title, subtitle, lit }) {
  const { x, y } = NODES[id];
  return (
    <g transform={`translate(${x - WIDTH / 2} ${y - HEIGHT / 2})`}>
      <rect width={WIDTH} height={HEIGHT} rx="12" fill={color(lit ? 'tint' : 'surface')} stroke={color(lit ? 'accent' : 'line')}
        strokeWidth={lit ? 1.5 : 1} style={{ transition: 'fill 0.3s, stroke 0.3s' }} />
      <text x={WIDTH / 2} y={22} textAnchor="middle" fontSize="13.5" fontWeight="700" fill={color('strong')}>{title}</text>
      <text x={WIDTH / 2} y={39} textAnchor="middle" fontSize="11" fill={color('muted')}>{subtitle}</text>
    </g>
  );
}

function Edge({ d, lit, warn, order = 0, uid, label, at }) {
  return (
    <>
      <path d={d} fill="none" stroke={color('line')} strokeWidth="2" />
      {(lit || warn) && (
        <path key={uid} d={d} fill="none" pathLength="1" stroke={color(warn ? 'warn' : 'accent')} strokeWidth="2.5"
          strokeLinecap="round" strokeDasharray={warn ? '0.04 0.05' : '1'}
          style={warn ? undefined : { animation: `draw 0.35s ${order * 0.16}s both ease-out` }} />
      )}
      {(lit || warn) && label && (
        <text key={`${uid}-label`} x={at[0]} y={at[1]} textAnchor={at[2] || 'middle'} fontSize="11.5" fontWeight="600"
          fill={color(warn ? 'warn' : 'accent')} stroke={color('canvas')} strokeWidth="5" paintOrder="stroke">
          {label}
        </text>
      )}
    </>
  );
}

export default function SystemMap({ uid, route, users, people }) {
  const { stages = {} } = route || {};
  const has = stage => Boolean(stages[stage]);
  const when = stage => stages[stage] && stages[stage].when;
  // Bot replies start on the server that asked, so they leave from the recipient's side.
  const names = { left: people.alice.username, right: people.bob.username };
  const sender = route && (route.from === names.right || (route.from !== names.left && route.to === names.right)) ? 'right' : 'left';
  const receiver = route && (route.to === names.left ? 'left' : route.to === names.right ? 'right' : null);
  const serverOf = side => {
    if (route && side === sender && stages.received) return stages.received.server;
    if (route && side === receiver && stages.delivered) return stages.delivered.server;
    return users[side === 'left' ? 'alice' : 'bob'].server;
  };
  const sent = side => side === sender;
  const got = side => side === receiver;
  const fromBrowser = side => sent(side) && Boolean(route && route.encrypted);
  const missed = has('offline') && !has('delivered');

  const browserEdge = side => {
    const outer = side === 'left' ? 0 : 640;
    const inner = side === 'left' ? NODES.left.x - WIDTH / 2 : NODES.right.x + WIDTH / 2;
    const up = sent(side);
    return (
      <Edge
        key={side}
        uid={uid}
        d={up ? `M${outer} 150H${inner}` : `M${inner} 150H${outer}`}
        lit={(up && fromBrowser(side)) || (got(side) && has('delivered'))}
        order={up ? 0 : 4}
      />
    );
  };
  const x = { left: NODES.left.x, right: NODES.right.x };
  const kafkaEdge = side => {
    const edge = side === 'left' ? 320 - WIDTH / 2 : 320 + WIDTH / 2;
    const start = side === 'left' ? x.left + WIDTH / 2 : x.right - WIDTH / 2;
    return (
      <Edge key={side} uid={uid} d={`M${start} 162H${edge}`} lit={sent(side) && has('kafka')} order={1} label={when('kafka')}
        at={[(start + edge) / 2, 180]} />
    );
  };
  const redisEdge = side => {
    const edge = side === 'left' ? 320 - WIDTH / 2 : 320 + WIDTH / 2;
    const up = `M${x[side]} 124V84Q${x[side]} 60 ${x[side] + (side === 'left' ? 24 : -24)} 60H${edge}`;
    const down = `M${edge} 60H${x[side] + (side === 'left' ? 24 : -24)}Q${x[side]} 60 ${x[side]} 84V124`;
    const outgoing = sent(side) && has('redis');
    const incoming = got(side) && (has('delivered') || missed);
    const both = outgoing && incoming;
    return (
      <Edge key={side} uid={uid} d={incoming && !both ? down : up} lit={outgoing || (incoming && !missed)}
        warn={incoming && missed && !outgoing} order={incoming && !both ? 3 : 2}
        label={incoming && !both ? (missed ? 'offline' : when('delivered')) : when(both ? 'delivered' : 'redis')}
        at={[side === 'left' ? 178 : 462, 48]} />
    );
  };

  return (
    <Box as="svg" viewBox="0 0 640 306" w="full" maxH="38vh" role="img" fontFamily="body"
      aria-label={uid ? 'Route the selected message took through the servers' : 'Map of the servers'}
      sx={{ '@keyframes draw': { from: { strokeDashoffset: 1 }, to: { strokeDashoffset: 0 } } }}>
      {['left', 'right'].map(browserEdge)}
      {['left', 'right'].map(redisEdge)}
      {['left', 'right'].map(kafkaEdge)}
      <Edge uid={uid} d="M320 198V242" lit={has('persisted')} order={3} label={when('persisted')} at={[330, 225, 'start']} />
      {['left', 'right'].map(side => (
        <Node key={side} id={side} title={serverOf(side) || 'No server'} subtitle={side === 'left' ? 'Alice’s server' : 'Bob’s server'}
          lit={(sent(side) && has('received')) || (got(side) && has('delivered'))} />
      ))}
      <Node id="redis" title="Redis" subtitle="live delivery" lit={has('redis')} />
      <Node id="kafka" title="Kafka" subtitle="message queue" lit={has('kafka')} />
      <Node id="postgres" title="Postgres" subtitle="history" lit={has('persisted')} />
    </Box>
  );
}
