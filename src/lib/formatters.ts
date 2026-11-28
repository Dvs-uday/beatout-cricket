// Formatters and helper utilities for BeatOut

/**
 * Format survival time:
 * - mm:ss (e.g., "04:32", "00:09")
 * - h:mm:ss when duration >= 1 hour (e.g., "1:15:40")
 */
export function formatSurvivalTime(seconds: number | null | undefined): string {
  if (seconds === null || seconds === undefined || isNaN(seconds) || seconds < 0) {
    return '00:00';
  }

  const rounded = Math.floor(seconds);
  const hours = Math.floor(rounded / 3600);
  const minutes = Math.floor((rounded % 3600) / 60);
  const secs = rounded % 60;

  const paddedM = String(minutes).padStart(2, '0');
  const paddedS = String(secs).padStart(2, '0');

  if (hours > 0) {
    return `${hours}:${paddedM}:${paddedS}`;
  }
  return `${paddedM}:${paddedS}`;
}

/**
 * Human friendly date formatter (e.g. "Sun, 28 Nov 2026")
 */
export function formatDate(dateStr: string): string {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  return date.toLocaleDateString(undefined, {
    weekday: 'short',
    year: 'numeric',
    month: 'short',
    day: 'numeric'
  });
}

/**
 * Export generic tabular data as downloadable CSV
 */
export function exportToCSV(filename: string, headers: string[], rows: (string | number)[][]): void {
  const csvContent = [
    headers.map(h => `"${String(h).replace(/"/g, '""')}"`).join(','),
    ...rows.map(row =>
      row.map(cell => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(',')
    )
  ].join('\r\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', `${filename.replace(/\s+/g, '_')}_${new Date().toISOString().slice(0, 10)}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Generate formatted WhatsApp message for Match or Round summary
 */
export function generateWhatsAppSummary(params: {
  matchTitle?: string;
  matchDate: string;
  roundNumber?: number;
  bestBatsman?: { name: string; time: string };
  bestBowler?: { name: string; wickets: number; bowled: number; caught: number };
  batsmenRankings: { rank: number; name: string; time: string; outBy?: string }[];
  bowlersRankings: { rank: number; name: string; wickets: number; bowled: number; caught: number }[];
}): string {
  const lines: string[] = [];
  lines.push(`🏏 *BEATOUT CASUAL CRICKET* 🏏`);
  lines.push(`📅 *Date:* ${formatDate(params.matchDate)}`);
  if (params.matchTitle) lines.push(`🏆 *Match:* ${params.matchTitle}`);
  if (params.roundNumber) lines.push(`🔄 *Round:* ${params.roundNumber}`);
  lines.push(``);

  if (params.bestBatsman) {
    lines.push(`👑 *Best Batsman:* ${params.bestBatsman.name} (⏱️ ${params.bestBatsman.time})`);
  }
  if (params.bestBowler) {
    lines.push(`🎯 *Best Bowler:* ${params.bestBowler.name} (${params.bestBowler.wickets} wkts: ${params.bestBowler.bowled}B / ${params.bestBowler.caught}C)`);
  }
  lines.push(``);

  lines.push(`⏱️ *BATSMAN SURVIVAL RANKINGS:*`);
  params.batsmenRankings.slice(0, 10).forEach(b => {
    lines.push(`${b.rank}. *${b.name}* - ${b.time}${b.outBy ? ` (${b.outBy})` : ''}`);
  });

  if (params.bowlersRankings.length > 0) {
    lines.push(``);
    lines.push(`🎯 *BOWLER WICKETS:*`);
    params.bowlersRankings.slice(0, 5).forEach(bw => {
      lines.push(`${bw.rank}. *${bw.name}* - ${bw.wickets} wkts (${bw.bowled} bowled, ${bw.caught} caught)`);
    });
  }

  lines.push(``);
  lines.push(`⚡ Scored with BeatOut PWA`);
  return lines.join('\n');
}
