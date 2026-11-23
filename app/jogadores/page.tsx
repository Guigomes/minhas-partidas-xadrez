import { redirect } from 'next/navigation';
import { player } from '@/lib/config/player';

export default function PlayersPage() {
  redirect(`/jogadores/cbx-${player.cbxId}#adversarios`);
}
