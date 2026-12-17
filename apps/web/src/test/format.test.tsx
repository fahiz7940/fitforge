import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { passwordStrength } from '@fitforge/shared';
import { cmToFtIn, ftInToCm, kgToLb, lbToKg, timeAgo } from '@/lib/format';
import { PasswordStrength } from '@/features/account/PasswordStrength';

describe('format helpers', () => {
  it('converts units both ways', () => {
    expect(kgToLb(100)).toBeCloseTo(220.5, 0);
    expect(lbToKg(220.5)).toBeCloseTo(100, 0);
    const { ft, inch } = cmToFtIn(180);
    expect(ftInToCm(ft, inch)).toBeGreaterThan(178);
  });
  it('formats relative time', () => {
    expect(timeAgo(new Date(Date.now() - 90_000))).toBe('1m');
    expect(timeAgo(new Date(Date.now() - 3 * 3600_000))).toBe('3h');
  });
});

describe('password strength', () => {
  it('scores weak and strong passwords', () => {
    expect(passwordStrength('abc')).toBeLessThan(2);
    expect(passwordStrength('Str0ng!Passw0rd')).toBe(4);
  });
  it('renders a live label', () => {
    render(<PasswordStrength value="Str0ng!Passw0rd" />);
    expect(screen.getByText('Excellent')).toBeInTheDocument();
  });
});
