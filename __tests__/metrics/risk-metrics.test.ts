import { describe, it, expect } from 'vitest'

// Inline the math so we can test it independently of the route
function computeSortino(dailyReturns: number[], riskFreeDaily: number): number | null {
  if (dailyReturns.length < 5) return null
  const mean = dailyReturns.reduce((a, b) => a + b, 0) / dailyReturns.length
  const downsideVariance = dailyReturns.reduce((a, r) => {
    const diff = Math.min(r - riskFreeDaily, 0)
    return a + diff * diff
  }, 0) / dailyReturns.length
  const downsideDeviation = Math.sqrt(downsideVariance)
  if (downsideDeviation === 0) return null
  return Math.round(((mean - riskFreeDaily) / downsideDeviation) * Math.sqrt(252) * 100) / 100
}

function computeCalmar(totalReturnPct: number, maxDrawdownFraction: number, days: number): number | null {
  if (maxDrawdownFraction >= 0 || days === 0) return null
  const annualised = (totalReturnPct / 100) / (days / 365)
  return Math.round((annualised / Math.abs(maxDrawdownFraction)) * 100) / 100
}

function computeProfitFactor(pnls: number[]): number | null {
  const grossWins   = pnls.filter(p => p > 0).reduce((s, p) => s + p, 0)
  const grossLosses = pnls.filter(p => p < 0).reduce((s, p) => s + Math.abs(p), 0)
  if (grossLosses === 0) return null
  return Math.round((grossWins / grossLosses) * 100) / 100
}

describe('computeSortino', () => {
  it('returns null when fewer than 5 returns', () => {
    expect(computeSortino([0.01, 0.02, -0.01], 0.05 / 252)).toBeNull()
  })

  it('returns null when all returns are above risk-free (no downside)', () => {
    const returns = Array(10).fill(0.01)
    expect(computeSortino(returns, 0.05 / 252)).toBeNull()
  })

  it('returns a positive ratio for a return series with moderate downside', () => {
    const returns = [0.02, -0.01, 0.015, -0.005, 0.012, 0.008, -0.003, 0.01, 0.005, -0.008]
    const result = computeSortino(returns, 0.05 / 252)
    expect(result).not.toBeNull()
    expect(typeof result).toBe('number')
  })

  it('ignores upside volatility so Sortino exceeds Sharpe when upside variance is large', () => {
    const returns = [0.03, 0.03, 0.03, 0.03, 0.03, 0.03, 0.03, 0.03, 0.03, -0.15]
    const rf = 0.05 / 252
    const mean = returns.reduce((a, b) => a + b, 0) / returns.length
    const variance = returns.reduce((a, b) => a + (b - mean) ** 2, 0) / returns.length
    const sharpe = ((mean - rf) / Math.sqrt(variance)) * Math.sqrt(252)
    const sortino = computeSortino(returns, rf)!
    expect(sortino).toBeGreaterThan(sharpe)
  })
})

describe('computeCalmar', () => {
  it('returns null when maxDrawdown is 0', () => {
    expect(computeCalmar(20, 0, 365)).toBeNull()
  })

  it('returns null when days is 0', () => {
    expect(computeCalmar(20, -0.10, 0)).toBeNull()
  })

  it('returns positive Calmar for positive return with drawdown', () => {
    const result = computeCalmar(20, -0.10, 365)
    expect(result).not.toBeNull()
    expect(result!).toBeGreaterThan(0)
    expect(result!).toBeCloseTo(2, 0)
  })
})

describe('computeProfitFactor', () => {
  it('returns null when there are no losing trades', () => {
    expect(computeProfitFactor([100, 200, 50])).toBeNull()
  })

  it('returns ratio of gross wins to gross losses', () => {
    const result = computeProfitFactor([300, -100, 200, -50])
    expect(result).not.toBeNull()
    expect(result).toBeCloseTo(3.33, 1)
  })
})
