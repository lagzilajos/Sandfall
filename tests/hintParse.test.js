import { describe, it, expect } from 'vitest';
import { parseHint } from '../src/ui/hintParse.js';
import { pourHint, suckHint } from '../src/game/hose.js';

const keyed = (keys, text, hold = false) => ({ keys, hold, text });
const plain = (text, warn = false) => ({ keys: null, hold: false, text, warn });

describe('parseHint', () => {
  it('is empty for no hint', () => { expect(parseHint('')).toEqual([]); });

  it.each(['E', 'F', 'R'])('reads the %s key', (k) => {
    expect(parseHint(`${k} — do it`)).toEqual([keyed([k], 'do it')]);
  });

  it('reads hold actions, with the key or the mouse', () => {
    expect(parseHint('Hold E — suck fuel')).toEqual([keyed(['E'], 'suck fuel', true)]);
    expect(parseHint('Hold click — stir (40%)')).toEqual([keyed(['Click'], 'stir (40%)', true)]);
    expect(parseHint('Hold click — stirring… 40%')).toEqual([keyed(['Click'], 'stirring… 40%', true)]);
    expect(parseHint('Hold click — fill the evaporator · E — hang up hose')).toEqual([keyed(['Click'], 'fill the evaporator', true), keyed(['E'], 'hang up hose')]);
  });

  it('splits several prompts', () => {
    expect(parseHint('E — crane seat · F — pour fuel')).toEqual([keyed(['E'], 'crane seat'), keyed(['F'], 'pour fuel')]);
    expect(parseHint('F — add fuel (2/10) · E — pick up the pump')).toEqual([keyed(['F'], 'add fuel (2/10)'), keyed(['E'], 'pick up the pump')]);
    expect(parseHint('Hold click — pump · E — pick up the pump')).toEqual([keyed(['Click'], 'pump', true), keyed(['E'], 'pick up the pump')]);
  });

  it('keeps a part without a key with the piece before it', () => {
    expect(parseHint('E — build water barrel · 60 sand')).toEqual([keyed(['E'], 'build water barrel · 60 sand')]);
    expect(parseHint('E — fill mug (6 left) · F — upgrade · 300 coins')).toEqual([keyed(['E'], 'fill mug (6 left)'), keyed(['F'], 'upgrade · 300 coins')]);
    expect(parseHint('E — fill the can (3/10) · fuel ready 5')).toEqual([keyed(['E'], 'fill the can (3/10) · fuel ready 5')]);
    expect(parseHint('F — add sand 1/3 · water 0/2 · sea 0/2')).toEqual([keyed(['F'], 'add sand 1/3 · water 0/2 · sea 0/2')]);
  });

  it('lets plain text come before a key', () => {
    expect(parseHint('Station empty · F — upgrade · 300 coins')).toEqual([plain('Station empty', true), keyed(['F'], 'upgrade · 300 coins')]);
    expect(parseHint('Only inside a wall · E — hang up hose')).toEqual([plain('Only inside a wall', true), keyed(['E'], 'hang up hose')]);
    expect(parseHint('Aim at the sand pile · hold click — suck sand')).toEqual([plain('Aim at the sand pile'), keyed(['Click'], 'suck sand', true)]);
  });

  it('reads the crane seat controls', () => {
    expect(parseHint('E — get out · W/S — arm · Space/Shift — boom · Click — grab/drop · Hold click — pour')).toEqual([
      keyed(['E'], 'get out'), keyed(['W', 'S'], 'arm'), keyed(['Space', 'Shift'], 'boom'), keyed(['Click'], 'grab/drop'), keyed(['Click'], 'pour', true),
    ]);
  });

  it('marks refusals', () => {
    const refusals = ['Ring locked', 'Locked', 'Opens with The Abyss', 'Needs the gun shop key', 'Bag full (3/3)', "Can't get out here", "Can't pour there", 'Bed empty', 'Not on the machine', 'Out of reach', 'Station empty',
      'No room for sand there', 'Nothing in the grab', 'Lower the grab into the sand', 'Swing over the bed', 'Grab is full', 'Pot empty', 'Tank full', 'Hose too short',
      ...['far', 'nofuel', 'full'].map((r) => pourHint(r, 'sand')), pourHint('empty', 'sand'), ...['empty', 'full'].map((r) => pourHint(r, 'evap')), pourHint('full', 'cauldron'),
      ...['nofuel', 'full', 'notank', 'notwall', 'nowater'].map(suckHint)];
    for (const t of refusals) expect(parseHint(t)).toEqual([plain(t, true)]);
  });

  it('leaves information plain', () => {
    for (const t of ['Water barrel', 'Stirring… 40%', 'Needs sand 1/3 · water 0/2 · sea 0/2', 'Build the barricade around the vortex', 'Aim at the sand pile', 'Sandbags · 40 HP']) {
      expect(parseHint(t)).toEqual([plain(t)]);
    }
  });
});
