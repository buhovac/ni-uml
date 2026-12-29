import { describe, expect, it } from 'vitest';
import { neighbourId, withItemReplaced } from '../named-items';

const item = (id: string, name = id) => ({ id, name, updated_at: '' });
const items = [item('a'), item('b'), item('c')];

describe('neighbourId', () => {
    it.each([
        ['a', 'b'],
        ['b', 'c'],
        ['c', 'b'],
    ])('nakon brisanja %s fokus ide na %s', (removed, next) => {
        expect(neighbourId(items, removed)).toBe(next);
    });

    it('nakon brisanja jedine stavke nema koga fokusirati', () => {
        expect(neighbourId([item('a')], 'a')).toBeNull();
    });
});

it('withItemReplaced zadržava redoslijed', () => {
    expect(withItemReplaced(items, item('b', 'novo'))).toEqual([
        item('a'),
        item('b', 'novo'),
        item('c'),
    ]);
});
