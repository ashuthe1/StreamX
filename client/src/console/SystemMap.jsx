import React, { useEffect, useRef } from 'react';
import { Box } from '@chakra-ui/react';
import { IDS, nameOf } from './demo';

const color = name => `var(--chakra-colors-${name})`;

const MIDDLE = 150;
const CENTER = 400;
const SERVER = { left: 210, right: 590 };
const PERSON = { left: 48, right: 752 };
const WIDTH = 136;
const HEIGHT = 58;
const HALF = WIDTH / 2;
const STEP = 0.22;

function Node({ x, y, title, subtitle, lit }) {
  return (
    <g transform={`translate(${x - HALF} ${y - HEIGHT / 2})`}>
      <rect width={WIDTH} height={HEIGHT} rx="14" fill={color(lit ? 'tint' : 'surface')} stroke={color(lit ? 'accent' : 'faint')}
        strokeWidth={lit ? 1.75 : 1} style={{ transition: 'fill 0.3s, stroke 0.3s' }} />
      <text x={HALF} y={25} textAnchor="middle" fontSize="15" fontWeight="700" fill={color('strong')}>{title}</text>
      <text x={HALF} y={43} textAnchor="middle" fontSize="12" fill={color('muted')}>{subtitle}</text>
    </g>
  );
}

function Person({ side, name, online, lit }) {
  const x = PERSON[side];
  return (
    <g>
      <circle cx={x} cy={MIDDLE} r="26" fill={color(lit ? 'bubble' : 'raised')} stroke={color(lit ? 'accent' : 'faint')}
        strokeWidth={lit ? 1.75 : 1} style={{ transition: 'fill 0.3s, stroke 0.3s' }} />
      <text x={x} y={MIDDLE + 5} textAnchor="middle" fontSize="15" fontWeight="700" fill={color(lit ? 'onBubble' : 'strong')}>
        {name.slice(0, 2).toUpperCase()}
      </text>
      <text x={x} y={MIDDLE + 46} textAnchor="middle" fontSize="13" fontWeight="600" fill={color('strong')}>{name}</text>
      <text x={x} y={MIDDLE + 62} textAnchor="middle" fontSize="11.5" fill={color(online ? 'muted' : 'warn')}>
        {online ? 'online' : 'offline'}
      </text>
    </g>
  );
}

function Edge({ path, lit, warn, order = 0, uid, label, at, anchor = 'middle' }) {
  const packet = useRef(null);
  const active = lit || warn;

  useEffect(() => {
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!lit || still || !packet.current) return;
    packet.current.querySelectorAll('animateMotion, set').forEach(el => el.beginElementAt && el.beginElementAt(order * STEP));
  }, [lit, uid, order]);

  return (
    <g>
      <path d={path} fill="none" stroke={color('line')} strokeWidth="2" />
      {active && (
        <path key={uid} d={path} fill="none" pathLength="1" stroke={color(warn ? 'warn' : 'accent')} strokeWidth="2.5"
          strokeLinecap="round" strokeDasharray={warn ? '0.04 0.05' : '1'}
          style={warn ? undefined : { animation: `draw ${STEP * 1.6}s ${order * STEP}s both ease-out` }} />
      )}
      {lit && (
        <circle ref={packet} r="5.5" fill={color('strong')} opacity="0">
          <animateMotion begin="indefinite" dur={`${STEP * 1.6}s`} path={path} />
          <set attributeName="opacity" to="1" begin="indefinite" dur={`${STEP * 1.6}s`} />
        </circle>
      )}
      {active && label && (
        <text x={at[0]} y={at[1]} textAnchor={anchor} fontSize="13" fontWeight="700" fill={color(warn ? 'warn' : 'accent')}>
          {label}
        </text>
      )}
    </g>
  );
}

// Every path is drawn in the direction the message travels.
const between = (from, to, y) => (from < to ? `M${from + HALF} ${y}H${to - HALF}` : `M${from - HALF} ${y}H${to + HALF}`);

function overRedis(side, outgoing) {
  const x = SERVER[side];
  const inward = side === 'left' ? 1 : -1;
  const edge = CENTER - inward * HALF;
  const top = 45;
  const bottom = MIDDLE - HEIGHT / 2;
  return outgoing
    ? `M${x} ${bottom}V${top + 24}Q${x} ${top} ${x + inward * 24} ${top}H${edge}`
    : `M${edge} ${top}H${x + inward * 24}Q${x} ${top} ${x} ${top + 24}V${bottom}`;
}

export default function SystemMap({ uid, route, users, people }) {
  const { stages = {} } = route || {};
  const names = { left: people[IDS[0]].username, right: people[IDS[1]].username };
  const sideOf = username => (username === names.left ? 'left' : username === names.right ? 'right' : null);
  const receiver = route ? sideOf(route.to) : null;
  // Jarvis has no browser: replies start on the server that asked.
  const sender = route ? sideOf(route.from) || receiver : null;
  const fromBrowser = Boolean(route && sideOf(route.from));
  const missed = Boolean(stages.offline && !stages.delivered);
  const when = stage => stages[stage] && stages[stage].when;

  const serverName = side => {
    if (side === sender && stages.received) return stages.received.server;
    if (side === receiver && stages.delivered) return stages.delivered.server;
    return users[IDS[side === 'left' ? 0 : 1]].server;
  };

  const side = which => {
    const server = SERVER[which];
    const person = PERSON[which];
    const sends = which === sender;
    const receives = which === receiver;
    const user = IDS[which === 'left' ? 0 : 1];
    const outer = which === 'left' ? [person + 26, server - HALF] : [person - 26, server + HALF];
    const upload = sends && fromBrowser;
    const both = sends && receives;
    const labelX = (server + CENTER) / 2 + (which === 'left' ? -16 : 16);
    return (
      <g key={which}>
        <Edge uid={uid} path={upload ? `M${outer[0]} ${MIDDLE}H${outer[1]}` : `M${outer[1]} ${MIDDLE}H${outer[0]}`}
          lit={(upload && Boolean(stages.received)) || (receives && Boolean(stages.delivered))} order={upload ? 0 : 4} />
        <Edge uid={uid} path={overRedis(which, !receives || both)}
          lit={(sends && Boolean(stages.redis)) || (receives && Boolean(stages.delivered))}
          warn={receives && !sends && missed} order={receives && !both ? 3 : 2}
          label={receives && !both ? (missed ? 'offline' : when('delivered')) : when(both ? 'delivered' : 'redis')}
          at={[labelX, 34]} />
        <Edge uid={uid} path={between(server, CENTER, MIDDLE)} lit={sends && Boolean(stages.kafka)} order={1} label={when('kafka')}
          at={[(server + CENTER) / 2, MIDDLE - 10]} />
        <Node x={server} y={MIDDLE} title={serverName(which) || 'No server'} subtitle="Go server"
          lit={(sends && Boolean(stages.received)) || (receives && Boolean(stages.delivered))} />
        <Person side={which} name={nameOf(user)} online={users[user].status === 'online'}
          lit={upload || (receives && Boolean(stages.delivered))} />
      </g>
    );
  };

  return (
    <Box as="svg" viewBox="0 0 800 300" w="full" maxW="920px" mx="auto" display="block" role="img" fontFamily="body"
      aria-label={uid ? 'Route the selected message took through the servers' : 'Map of the servers'}
      sx={{ '@keyframes draw': { from: { strokeDashoffset: 1 }, to: { strokeDashoffset: 0 } } }}>
      {side('left')}
      {side('right')}
      <Edge uid={uid} path={`M${CENTER} ${MIDDLE + HEIGHT / 2}V${255 - HEIGHT / 2}`} lit={Boolean(stages.persisted)} order={3}
        label={when('persisted')} at={[CENTER + 12, 207]} anchor="start" />
      <Node x={CENTER} y={45} title="Redis" subtitle="live delivery" lit={Boolean(stages.redis)} />
      <Node x={CENTER} y={MIDDLE} title="Kafka" subtitle="message queue" lit={Boolean(stages.kafka)} />
      <Node x={CENTER} y={255} title="Postgres" subtitle="history" lit={Boolean(stages.persisted)} />
    </Box>
  );
}
