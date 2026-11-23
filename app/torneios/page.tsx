'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useMiguelTournamentScope, useScopedTournaments } from '@/lib/hooks/use-tournaments';
import { numberLabel } from '@/lib/tournament/campaigns';
import { normalizeText } from '@/lib/tournament/player-search';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { EmptyState } from '@/components/ui/empty-state';
import { PageSpinner } from '@/components/ui/spinner';
import { formatDate } from '@/lib/utils/date';

type TournamentListEntry = {
  tnr: string;
  name: string;
  date: string;
  timeControl: string | null;
  homologated: boolean | null;
  pgnCount: number;
  players: number | null;
  games: number;
};

export default function TournamentsPage() {
  const { tournamentIds, personalCampaigns, isLoading, isError } = useMiguelTournamentScope();
  const { data: tournaments, isLoading: loadingDetails, isError: detailsError } = useScopedTournaments(tournamentIds);
  const [search, setSearch] = useState('');
  const [timeControl, setTimeControl] = useState('');
  const [onlyPgn, setOnlyPgn] = useState(false);

  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get('q');
    if (q) setSearch(q);
  }, []);

  const entries = useMemo(() => {
    const items = (tournaments ?? []).map<TournamentListEntry>((t) => {
      const personalMatches = personalCampaigns.get(t.tnr)?.matches ?? [];
      return {
        tnr: t.tnr,
        name: t.name,
        date: t.date,
        timeControl: t.time_control ?? personalMatches[0]?.time_control ?? null,
        homologated: t.homologated ?? personalMatches[0]?.homologated ?? null,
        pgnCount: t.pgn_count || personalMatches.filter((m) => m.pgn).length,
        players: t.player_count,
        games: t.game_count,
      };
    });
    const withDetails = new Set(items.map((entry) => entry.tnr));
    for (const [tnr, campaign] of personalCampaigns) {
      if (withDetails.has(tnr)) continue;
      items.push({
        tnr,
        name: campaign.name,
        date: campaign.date,
        timeControl: campaign.matches[0].time_control,
        homologated: campaign.matches[0].homologated,
        pgnCount: campaign.matches.filter((m) => m.pgn).length,
        players: null,
        games: campaign.total,
      });
    }
    return items.sort((a, b) => b.date.localeCompare(a.date) || a.name.localeCompare(b.name, 'pt-BR'));
  }, [tournaments, personalCampaigns]);

  const filtered = useMemo(() => {
    const words = normalizeText(search).split(/\s+/).filter(Boolean);
    return entries.filter((t) => {
      if (timeControl && (t.timeControl ?? 'none') !== timeControl) return false;
      if (onlyPgn && !t.pgnCount) return false;
      const name = normalizeText(t.name);
      return words.every((w) => name.includes(w));
    });
  }, [entries, search, timeControl, onlyPgn]);

  if (isLoading || loadingDetails) return <PageSpinner />;

  return (
    <div className="container-app py-10 space-y-6">
      <div>
        <h1 className="font-display text-3xl text-brand-700 dark:text-brand-400">Torneios do Miguel</h1>
        <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
          Veja as campanhas, os adversários e as partidas registradas em cada torneio.
        </p>
      </div>

      {(isError || detailsError) && (
        <p role="alert">Parte do histórico pode estar indisponível. Atualize a página para tentar novamente.</p>
      )}

      <label className="flex items-center gap-2 text-sm font-medium text-gray-700 dark:text-gray-300">
        <input
          type="checkbox"
          checked={onlyPgn}
          onChange={(e) => setOnlyPgn(e.target.checked)}
          className="h-5 w-5 accent-brand-600"
        />
        Só torneios com lances (PGN)
      </label>

      <div className="grid gap-3 sm:grid-cols-[1fr_200px]">
        <Input
          label="Buscar torneio"
          placeholder="ex.: caxambu, fenac, sub 11 fem"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          hint={`${filtered.length} de ${entries.length} torneios`}
        />
        <Select label="Modalidade" value={timeControl} onChange={(e) => setTimeControl(e.target.value)}>
          <option value="">Todas</option>
          <option value="Clássico">Clássico</option>
          <option value="Rápido">Rápido</option>
          <option value="Blitz">Blitz</option>
          <option value="none">Não informada</option>
        </Select>
      </div>

      {!filtered.length ? (
        <EmptyState
          icon="🏆"
          title="Nenhum torneio encontrado"
          description="Tente outras palavras ou selecione todas as modalidades."
        />
      ) : (
        <ul className="space-y-2">
          {filtered.map((t) => {
            const campaign = personalCampaigns.get(t.tnr);
            return (
            <li key={t.tnr}>
              <Link href={`/torneios/${t.tnr}`} className="card block px-4 py-3 hover:border-brand-400 transition-colors">
                <p className="font-medium text-gray-900 dark:text-gray-100 break-words">{t.name}</p>
                {campaign && <p className="mt-2 text-sm font-semibold text-brand-700 dark:text-brand-300">{numberLabel(campaign.points)}/{campaign.total} pontos nas partidas registradas</p>}
                <div className="flex flex-wrap items-center gap-2 mt-2">
                  <span className="text-xs text-gray-500 dark:text-gray-400">{formatDate(t.date)}</span>
                  {t.players !== null && <Badge className="bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400">
                    {t.players} jogadores
                  </Badge>}
                  <Badge className="bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400">
                    {t.games} {t.games === 1 ? 'partida' : 'partidas'}{t.players === null && ' do Miguel'}
                  </Badge>
                  {t.timeControl && (
                    <Badge className="bg-gold/20 text-yellow-700 dark:bg-gold/10 dark:text-gold">{t.timeControl}</Badge>
                  )}
                  {t.pgnCount > 0 && (
                    <Badge className="bg-brand-50 text-brand-700 dark:bg-brand-950 dark:text-brand-300">
                      ♟ {t.pgnCount} com lances
                    </Badge>
                  )}
                  {t.homologated === true && (
                    <Badge className="bg-brand-50 text-brand-700 dark:bg-brand-950 dark:text-brand-300">
                      ✅ Homologado
                    </Badge>
                  )}
                  {t.homologated === false && (
                    <Badge className="bg-yellow-50 text-yellow-800 dark:bg-yellow-950/40 dark:text-yellow-300">
                      Não homologado
                    </Badge>
                  )}
                </div>
              </Link>
            </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
