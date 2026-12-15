<?php

declare(strict_types=1);

namespace App\Support\Tournaments;

use App\Models\Tournament;
use App\Support\Games\GameCatalog;

/** The rules of a championship, written from its own settings: what people read is what the service does. */
final class RulesText
{
    public static function compose(Tournament $tournament): string
    {
        $pairs = $tournament->teamSize() > 1;
        $side = $pairs ? 'a dupla' : 'o jogador';
        $local = fn ($moment): string => $moment->setTimezone('America/Sao_Paulo')->format('d/m/Y, H\hi');
        [$tolerance, $interval, $checkin] = [$tournament->tolerance_minutes, $tournament->interval_minutes, config('games.tournaments.checkin_minutes')];
        $sections = [
            'Modalidade' => GameCatalog::name($tournament->game).', '.mb_strtolower(GameCatalog::formatLabel($tournament->game, $tournament->format)).'. '.GameCatalog::configText($tournament->game, $tournament->config).' Regras do jogo: '.GameCatalog::format($tournament->game, $tournament->format)['rules_id'].', versão '.GameCatalog::format($tournament->game, $tournament->format)['rules_version'].'.',
            'Inscrição' => "Gratuita, de {$local($tournament->registration_opens_at)} a {$local($tournament->registration_closes_at)} (horário de Brasília), até {$tournament->capacity} ".($pairs ? 'duplas' : 'jogadores').'. É preciso ter conta de jogador ativa, e-mail confirmado e 18 anos ou mais. '.($pairs ? 'Um jogador convida o parceiro, e a inscrição só vale depois que o parceiro confirma. Cada pessoa joga em uma dupla só. ' : '').'Até a geração das chaves, dá para sair sem consequência. Depois dela, ninguém entra nem é trocado.',
            'Chaves' => 'Eliminatória simples: quem perde está fora. O sorteio é feito pelo sistema. O código do sorteio é escolhido antes das inscrições, o resumo dele fica público desde a publicação e o código é revelado junto com as chaves, para qualquer pessoa conferir. Se faltar gente para completar a chave, as folgas da primeira rodada são espalhadas por ela.',
            'Confrontos' => ($tournament->best_of === 1 ? 'Cada confronto é decidido em uma partida.' : "Cada confronto é uma melhor de {$tournament->best_of}: vence quem ganhar {$tournament->winsNeeded()} partidas.").' A primeira mão é sorteada na primeira partida'.($tournament->best_of === 1 ? '.' : ' e passa para o próximo lugar da mesa nas seguintes.').($interval > 0 ? " Entre um confronto e o seguinte há pelo menos {$interval} minutos." : ''),
            'Empate' => 'Não há empate: a partida só termina quando um lado fecha os tentos. Partida que termina sem vencedor (falha do serviço, encerramento pela administração ou saída dos dois lados) não conta e é jogada de novo.',
            'Presença' => "A presença é confirmada na página do campeonato, a partir de {$checkin} minutos antes do horário. A mesa abre quando todos confirmam. A tolerância de atraso é de {$tolerance} minutos. Depois que a mesa abre, e entre as partidas da série, todos têm {$tolerance} minutos para marcar que estão prontos.",
            'W.O.' => "Perde por W.O. {$side} que não confirmar a presença ou não ficar pronto".($pairs ? ', completa,' : '').' dentro do prazo. Se os dois lados faltarem, ninguém avança, e o próximo adversário passa direto. Se isso acontecer na final, não há campeão. Se o serviço ficar fora do ar, o prazo recomeça.',
            'Abandono' => 'Abandonar, cair e não voltar ou deixar o tempo acabar perde a partida em andamento'.($pairs ? ', também para o parceiro' : '').'. Quem desiste do campeonato, ou tem a conta suspensa, perde o confronto atual por W.O.',
            'Organização' => 'A administração pode remarcar, suspender ou cancelar, decidir W.O. e corrigir resultado, sempre com justificativa registrada. Corrigir um resultado que já teve rodada seguinte exige refazer essa rodada.',
            'Conquistas' => 'O campeão e o vice recebem uma conquista simbólica no perfil. Não há prêmio, aposta, cobrança nem vantagem em outros jogos, e as partidas não valem pontos na classificação do salão.',
        ];
        if (filled($tournament->extra_rules)) {
            $sections['Disposições deste campeonato'] = trim((string) $tournament->extra_rules);
        }
        $number = 0;

        return implode("\n\n", array_map(function (string $title, string $text) use (&$number): string {
            $number++;

            return "{$number}. {$title}\n{$text}";
        }, array_keys($sections), $sections));
    }
}
