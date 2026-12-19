import { GraphCanvas } from './GraphCanvas'
import type { EvidencePack, GraphSource } from '@/types/api'

/** Sous-graphe de la réponse, version compacte du panneau latéral (chargé à la demande). */
export default function SubgraphView({ pack, graphSource, expert }: { pack: EvidencePack; graphSource: GraphSource; expert: boolean }) {
  return <GraphCanvas pack={pack} graphSource={graphSource} expert={expert} variant="compact" />
}
