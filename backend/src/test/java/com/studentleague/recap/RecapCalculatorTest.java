package com.studentleague.recap;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.studentleague.matches.domain.ForfeitSide;
import com.studentleague.matches.domain.MatchEventType;
import com.studentleague.matches.domain.MatchStatus;
import com.studentleague.matches.entity.Match;
import com.studentleague.matches.entity.MatchEvent;
import com.studentleague.matches.entity.MatchLineupPlayer;
import com.studentleague.players.entity.PlayerProfile;
import com.studentleague.recap.dto.RecapResponse;
import com.studentleague.teams.entity.Team;
import org.junit.jupiter.api.Test;

import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

class RecapCalculatorTest {

    @Test
    void forfeitMatchesStayOutOfGoalRecordsAndGoalsPerMatch() {
        UUID home = UUID.randomUUID();
        UUID away = UUID.randomUUID();
        UUID scorer = UUID.randomUUID();
        Match open = finished(home, away, 2, 1);
        Match forfeit = finished(home, away, 5, 0);
        forfeit.setForfeit(ForfeitSide.AWAY);

        MatchEvent openGoal = goal(open.getId(), scorer, home, 120, 1);
        MatchEvent forfeitGoal = goal(forfeit.getId(), scorer, home, 30, 1);

        RecapResponse recap = RecapCalculator.build(
                List.of(open, forfeit),
                Map.of(open.getId(), List.of(openGoal), forfeit.getId(), List.of(forfeitGoal)),
                Map.of(),
                Map.of(scorer, profile(scorer, "Иван", "Смирнов")),
                Map.of(home, team(home, "Физтех"), away, team(away, "Юристы")),
                Map.of()
        );

        assertThat(recap.summary().matchesPlayed()).isEqualTo(2);
        assertThat(recap.summary().goals()).isEqualTo(3);
        assertThat(recap.summary().goalsPerMatch()).isEqualTo(3.0);
        assertThat(recap.matchRecords().highestScoringMatch().goals()).isEqualTo(3);
        assertThat(recap.goalRecords().fastestGoal().gameTimeSeconds()).isEqualTo(120);
        assertThat(recap.attack().topScorers().getFirst().goals()).isEqualTo(1);
        assertThat(recap.goalsByTime().firstHalfGoals()).isEqualTo(1);
        assertThat(recap.goalsByTime().buckets().get(0).goals()).isEqualTo(1);
    }

    @Test
    void goalsWithoutPositiveGameTimeStayOutOfTimeRecords() {
        UUID home = UUID.randomUUID();
        UUID away = UUID.randomUUID();
        UUID scorer = UUID.randomUUID();
        Match match = finished(home, away, 2, 0);
        MatchEvent missing = goal(match.getId(), scorer, home, null, 1);
        MatchEvent zero = goal(match.getId(), scorer, home, 0, 1);
        MatchEvent timed = goal(match.getId(), scorer, home, 90, 1);

        RecapResponse recap = RecapCalculator.build(
                List.of(match),
                Map.of(match.getId(), List.of(missing, zero, timed)),
                Map.of(),
                Map.of(scorer, profile(scorer, "Иван", "Смирнов")),
                Map.of(home, team(home, "Физтех"), away, team(away, "Юристы")),
                Map.of()
        );

        assertThat(recap.goalRecords().fastestGoal().gameTimeSeconds()).isEqualTo(90);
        assertThat(recap.goalRecords().latestGoal().gameTimeSeconds()).isEqualTo(90);
    }

    @Test
    void comebackUsesGoalOrderAndCountsARecoveredDeficit() {
        UUID home = UUID.randomUUID();
        UUID away = UUID.randomUUID();
        UUID homeScorer = UUID.randomUUID();
        UUID awayScorer = UUID.randomUUID();
        Match match = finished(home, away, 3, 2);
        List<MatchEvent> events = List.of(
                goal(match.getId(), awayScorer, away, 60, 1),
                goal(match.getId(), awayScorer, away, 120, 1),
                goal(match.getId(), homeScorer, home, 400, 1),
                goal(match.getId(), homeScorer, home, 800, 2),
                goal(match.getId(), homeScorer, home, 1200, 2)
        );

        RecapResponse recap = RecapCalculator.build(
                List.of(match),
                Map.of(match.getId(), events),
                Map.of(),
                Map.of(
                        homeScorer, profile(homeScorer, "Иван", "Смирнов"),
                        awayScorer, profile(awayScorer, "Пётр", "Орлов")
                ),
                Map.of(home, team(home, "Физтех"), away, team(away, "Юристы")),
                Map.of()
        );

        assertThat(recap.matchRecords().biggestComeback().deficit()).isEqualTo(2);
        assertThat(recap.matchRecords().biggestComeback().teamName()).isEqualTo("Физтех");
        assertThat(recap.matchRecords().biggestComeback().result()).isEqualTo("win");
    }

    @Test
    void mismatchedOneAllDrawIsNotAComeback() {
        UUID home = UUID.randomUUID();
        UUID away = UUID.randomUUID();
        UUID homeScorer = UUID.randomUUID();
        UUID awayScorer = UUID.randomUUID();
        Match match = finished(home, away, 1, 1);
        List<MatchEvent> events = List.of(
                goal(match.getId(), awayScorer, away, 60, 1),
                goal(match.getId(), awayScorer, away, 120, 1),
                goal(match.getId(), homeScorer, home, 400, 1)
        );

        RecapResponse recap = RecapCalculator.build(
                List.of(match),
                Map.of(match.getId(), events),
                Map.of(),
                Map.of(
                        homeScorer, profile(homeScorer, "Иван", "Смирнов"),
                        awayScorer, profile(awayScorer, "Пётр", "Орлов")
                ),
                Map.of(home, team(home, "Физтех"), away, team(away, "Юристы")),
                Map.of()
        );

        assertThat(recap.matchRecords().highestScoringMatch().goals()).isEqualTo(2);
        assertThat(recap.matchRecords().biggestComeback()).isNull();
    }

    @Test
    void matchingReplayStillSelectsAValidComeback() {
        UUID home = UUID.randomUUID();
        UUID away = UUID.randomUUID();
        UUID homeScorer = UUID.randomUUID();
        UUID awayScorer = UUID.randomUUID();
        Match broken = finished(home, away, 1, 1);
        Match valid = finished(home, away, 2, 1);
        List<MatchEvent> brokenEvents = List.of(
                goal(broken.getId(), awayScorer, away, 40, 1),
                goal(broken.getId(), awayScorer, away, 80, 1),
                goal(broken.getId(), homeScorer, home, 200, 1)
        );
        List<MatchEvent> validEvents = List.of(
                goal(valid.getId(), awayScorer, away, 50, 1),
                goal(valid.getId(), homeScorer, home, 300, 1),
                goal(valid.getId(), homeScorer, home, 700, 2)
        );

        RecapResponse recap = RecapCalculator.build(
                List.of(broken, valid),
                Map.of(broken.getId(), brokenEvents, valid.getId(), validEvents),
                Map.of(),
                Map.of(
                        homeScorer, profile(homeScorer, "Иван", "Смирнов"),
                        awayScorer, profile(awayScorer, "Пётр", "Орлов")
                ),
                Map.of(home, team(home, "Физтех"), away, team(away, "Юристы")),
                Map.of()
        );

        assertThat(recap.matchRecords().biggestComeback().matchId()).isEqualTo(valid.getId());
        assertThat(recap.matchRecords().biggestComeback().deficit()).isEqualTo(1);
        assertThat(recap.matchRecords().biggestComeback().homeScore()).isEqualTo(2);
        assertThat(recap.matchRecords().biggestComeback().awayScore()).isEqualTo(1);
        assertThat(recap.matchRecords().biggestComeback().result()).isEqualTo("win");
    }

    @Test
    void duoCountsGoalsWithScorerAndAssister() {
        UUID home = UUID.randomUUID();
        UUID away = UUID.randomUUID();
        UUID scorer = UUID.randomUUID();
        UUID assister = UUID.randomUUID();
        Match match = finished(home, away, 2, 0);
        MatchEvent first = goal(match.getId(), scorer, home, 80, 1);
        first.setSecondaryPlayerId(assister);
        MatchEvent second = goal(match.getId(), scorer, home, 200, 1);
        second.setSecondaryPlayerId(assister);

        RecapResponse recap = RecapCalculator.build(
                List.of(match),
                Map.of(match.getId(), List.of(first, second)),
                Map.of(),
                Map.of(
                        scorer, profile(scorer, "Иван", "Смирнов"),
                        assister, profile(assister, "Пётр", "Орлов")
                ),
                Map.of(home, team(home, "Физтех"), away, team(away, "Юристы")),
                Map.of()
        );

        assertThat(recap.attack().topDuo().goalsTogether()).isEqualTo(2);
        assertThat(recap.attack().topDuo().scorerName()).isEqualTo("Смирнов Иван");
        assertThat(recap.attack().topDuo().assisterName()).isEqualTo("Орлов Пётр");
        assertThat(recap.attack().topAssister().assists()).isEqualTo(2);
    }

    @Test
    void emptyMetricsBecomeNull() {
        RecapResponse recap = RecapCalculator.build(
                List.of(),
                Map.of(),
                Map.of(),
                Map.of(),
                Map.of(),
                Map.of()
        );

        assertThat(recap.year()).isEqualTo(2026);
        assertThat(recap.summary()).isNull();
        assertThat(recap.attack()).isNull();
        assertThat(recap.goalRecords()).isNull();
        assertThat(recap.goalsByTime()).isNull();
        assertThat(recap.teamRecords()).isNull();
        assertThat(recap.matchRecords()).isNull();
        assertThat(recap.goalkeepersAndSaves()).isNull();
        assertThat(recap.discipline()).isNull();
        assertThat(recap.funStats()).isNull();
        assertThat(recap.personal()).isNull();
    }

    @Test
    void zeroCleanSheetsAndZeroCardsStayNull() {
        UUID home = UUID.randomUUID();
        UUID away = UUID.randomUUID();
        Match match = finished(home, away, 1, 1);
        RecapResponse recap = RecapCalculator.build(
                List.of(match),
                Map.of(),
                Map.of(),
                Map.of(),
                Map.of(home, team(home, "Физтех"), away, team(away, "Юристы")),
                Map.of()
        );

        assertThat(recap.summary().goals()).isEqualTo(2);
        assertThat(recap.goalkeepersAndSaves()).isNull();
        assertThat(recap.discipline()).isNull();
        assertThat(recap.goalRecords()).isNull();
        assertThat(recap.goalsByTime()).isNull();
    }

    @Test
    void recapKeepsCleanSheetsAndDropsAnalystSaves() {
        UUID home = UUID.randomUUID();
        UUID away = UUID.randomUUID();
        UUID keeper = UUID.randomUUID();
        Match match = finished(home, away, 1, 0);
        match.setHomeGoalkeeperId(keeper);
        RecapResponse recap = RecapCalculator.build(
                List.of(match),
                Map.of(),
                Map.of(),
                Map.of(keeper, profile(keeper, "Артём", "Волков")),
                Map.of(home, team(home, "Физтех"), away, team(away, "Юристы")),
                Map.of()
        );

        assertThat(recap.goalkeepersAndSaves().mostCleanSheets().cleanSheets()).isEqualTo(1);
        assertThat(recap.goalkeepersAndSaves().mostCleanSheets().playerName()).isEqualTo("Волков Артём");
    }

    @Test
    void timedGoalsFillBucketsHalvesAndLastTwoMinutes() {
        UUID home = UUID.randomUUID();
        UUID away = UUID.randomUUID();
        UUID scorer = UUID.randomUUID();
        Match match = finished(home, away, 4, 0);
        match.setPeriodCount(2);
        match.setPeriodLengthSeconds(15 * 60);
        List<MatchEvent> events = List.of(
                goal(match.getId(), scorer, home, 4 * 60, 1),
                goal(match.getId(), scorer, home, 12 * 60, 1),
                goal(match.getId(), scorer, home, 18 * 60, 2),
                goal(match.getId(), scorer, home, 29 * 60, 2)
        );

        RecapResponse recap = RecapCalculator.build(
                List.of(match),
                Map.of(match.getId(), events),
                Map.of(),
                Map.of(scorer, profile(scorer, "Иван", "Смирнов")),
                Map.of(home, team(home, "Физтех"), away, team(away, "Юристы")),
                Map.of()
        );

        assertThat(recap.goalsByTime().buckets()).hasSize(9);
        assertThat(recap.goalsByTime().buckets().get(0).label()).isEqualTo("0–5'");
        assertThat(recap.goalsByTime().buckets().get(0).goals()).isEqualTo(1);
        assertThat(recap.goalsByTime().buckets().get(2).goals()).isEqualTo(1);
        assertThat(recap.goalsByTime().buckets().get(3).label()).isEqualTo("15–20'");
        assertThat(recap.goalsByTime().buckets().get(3).goals()).isEqualTo(1);
        assertThat(recap.goalsByTime().buckets().get(5).label()).isEqualTo("25–30'");
        assertThat(recap.goalsByTime().buckets().get(5).goals()).isEqualTo(1);
        assertThat(recap.goalsByTime().mostProductiveBucket().goals()).isEqualTo(1);
        assertThat(recap.goalsByTime().firstHalfGoals()).isEqualTo(2);
        assertThat(recap.goalsByTime().secondHalfGoals()).isEqualTo(2);
        assertThat(recap.goalsByTime().firstHalfShare()).isEqualTo(50.0);
        assertThat(recap.goalsByTime().secondHalfShare()).isEqualTo(50.0);
        assertThat(recap.goalsByTime().lastTwoMinutesGoals()).isEqualTo(1);
    }

    @Test
    void secondHalfLegacyClockGoesToMatchMinuteBucket() {
        UUID home = UUID.randomUUID();
        UUID away = UUID.randomUUID();
        UUID scorer = UUID.randomUUID();
        Match match = finished(home, away, 1, 0);
        match.setPeriodLengthSeconds(15 * 60);
        MatchEvent legacy = goal(match.getId(), scorer, home, 3 * 60, 2);

        RecapResponse recap = RecapCalculator.build(
                List.of(match),
                Map.of(match.getId(), List.of(legacy)),
                Map.of(),
                Map.of(scorer, profile(scorer, "Иван", "Смирнов")),
                Map.of(home, team(home, "Физтех"), away, team(away, "Юристы")),
                Map.of()
        );

        assertThat(recap.goalsByTime().buckets().get(0).goals()).isNull();
        assertThat(recap.goalsByTime().buckets().get(3).label()).isEqualTo("15–20'");
        assertThat(recap.goalsByTime().buckets().get(3).goals()).isEqualTo(1);
        assertThat(recap.goalsByTime().secondHalfGoals()).isEqualTo(1);
        assertThat(recap.goalsByTime().firstHalfGoals()).isNull();
        assertThat(recap.goalsByTime().firstHalfShare()).isNull();
    }

    @Test
    void mostProductiveBucketPicksTheHighestCount() {
        UUID home = UUID.randomUUID();
        UUID away = UUID.randomUUID();
        UUID scorer = UUID.randomUUID();
        Match match = finished(home, away, 3, 0);
        List<MatchEvent> events = List.of(
                goal(match.getId(), scorer, home, 6 * 60, 1),
                goal(match.getId(), scorer, home, 7 * 60, 1),
                goal(match.getId(), scorer, home, 8 * 60, 1)
        );

        RecapResponse recap = RecapCalculator.build(
                List.of(match),
                Map.of(match.getId(), events),
                Map.of(),
                Map.of(scorer, profile(scorer, "Иван", "Смирнов")),
                Map.of(home, team(home, "Физтех"), away, team(away, "Юристы")),
                Map.of()
        );

        assertThat(recap.goalsByTime().mostProductiveBucket().label()).isEqualTo("5–10'");
        assertThat(recap.goalsByTime().mostProductiveBucket().goals()).isEqualTo(3);
    }

    @Test
    void untimedGoalsLeaveTimingNull() {
        UUID home = UUID.randomUUID();
        UUID away = UUID.randomUUID();
        UUID scorer = UUID.randomUUID();
        Match match = finished(home, away, 2, 0);
        RecapResponse recap = RecapCalculator.build(
                List.of(match),
                Map.of(match.getId(), List.of(
                        goal(match.getId(), scorer, home, null, 1),
                        goal(match.getId(), scorer, home, 0, 1)
                )),
                Map.of(),
                Map.of(scorer, profile(scorer, "Иван", "Смирнов")),
                Map.of(home, team(home, "Физтех"), away, team(away, "Юристы")),
                Map.of()
        );

        assertThat(recap.goalsByTime()).isNull();
        assertThat(recap.goalRecords().bestSingleMatchPerformance().goals()).isEqualTo(2);
    }

    @Test
    void wrappedV3AddsAvatarsLogosCommonScoreAndFunStats() throws Exception {
        UUID home = UUID.randomUUID();
        UUID away = UUID.randomUUID();
        UUID scorer = UUID.randomUUID();
        UUID assister = UUID.randomUUID();
        UUID keeper = UUID.randomUUID();
        List<Match> matches = new ArrayList<>();
        Map<UUID, List<MatchEvent>> events = new HashMap<>();
        Map<UUID, List<MatchLineupPlayer>> lineups = new HashMap<>();
        for (int i = 0; i < 5; i++) {
            int homeScore = switch (i) {
                case 0 -> 4;
                case 1 -> 2;
                case 2 -> 3;
                case 3 -> 5;
                default -> 0;
            };
            int awayScore = switch (i) {
                case 0 -> 2;
                case 1 -> 4;
                case 2 -> 1;
                default -> 0;
            };
            Instant when = i <= 1
                    ? Instant.parse("2026-09-01T12:00:00Z")
                    : Instant.parse("2026-09-0" + (i + 1) + "T12:00:00Z");
            Match match = finished(home, away, homeScore, awayScore, when);
            match.setHomeGoalkeeperId(keeper);
            matches.add(match);
            MatchEvent goal = goal(match.getId(), scorer, home, 80 + i, 1);
            if (i < 2) {
                goal.setSecondaryPlayerId(assister);
            }
            List<MatchEvent> matchEvents = new ArrayList<>();
            matchEvents.add(goal);
            if (i == 0) {
                matchEvents.add(goal(match.getId(), scorer, home, 200, 1));
                matchEvents.add(goal(match.getId(), scorer, home, 400, 1));
                matchEvents.add(goal(match.getId(), scorer, home, 600, 1));
                matchEvents.add(goal(match.getId(), assister, home, 800, 2));
                matchEvents.add(goal(match.getId(), assister, home, 900, 2));
                matchEvents.add(card(match.getId(), assister, away, MatchEventType.YELLOW_CARD));
            }
            if (i == 1) {
                MatchEvent awayGoal = goal(match.getId(), assister, away, 100, 1);
                matchEvents.add(awayGoal);
                matchEvents.add(goal(match.getId(), assister, away, 140, 1));
                matchEvents.add(goal(match.getId(), assister, away, 180, 1));
                matchEvents.add(goal(match.getId(), assister, away, 220, 1));
            }
            events.put(match.getId(), matchEvents);
            lineups.put(match.getId(), List.of(
                    lineup(match.getId(), home, scorer),
                    lineup(match.getId(), home, keeper),
                    lineup(match.getId(), away, assister)
            ));
        }

        RecapResponse recap = RecapCalculator.build(
                matches,
                events,
                lineups,
                Map.of(
                        scorer, profile(scorer, "Иван", "Смирнов"),
                        assister, profile(assister, "Пётр", "Орлов"),
                        keeper, profile(keeper, "Артём", "Волков")
                ),
                Map.of(
                        home, team(home, "Физтех", "/media/crests/home.png"),
                        away, team(away, "Юристы", "/media/crests/away.png")
                ),
                Map.of(
                        scorer, "/media/avatars/smirnov.png",
                        assister, "/media/avatars/orlov.png",
                        keeper, "/media/avatars/volkov.png"
                )
        );

        assertThat(recap.attack().topScorers().getFirst().avatarUrl()).isEqualTo("/media/avatars/smirnov.png");
        assertThat(recap.attack().topAssister().avatarUrl()).isEqualTo("/media/avatars/orlov.png");
        assertThat(recap.attack().topGoalContributions().avatarUrl()).isNotBlank();
        assertThat(recap.attack().topDuo().scorerAvatarUrl()).isEqualTo("/media/avatars/smirnov.png");
        assertThat(recap.attack().topDuo().assisterAvatarUrl()).isEqualTo("/media/avatars/orlov.png");
        assertThat(recap.goalRecords().bestSingleMatchPerformance().avatarUrl()).isEqualTo("/media/avatars/smirnov.png");
        assertThat(recap.goalRecords().fastestGoal().avatarUrl()).isNotBlank();
        assertThat(recap.goalRecords().fastestGoal().homeTeamName()).isEqualTo("Физтех");
        assertThat(recap.goalRecords().fastestGoal().awayTeamName()).isEqualTo("Юристы");
        assertThat(recap.goalRecords().fastestGoal().homeTeamLogoUrl()).isEqualTo("/media/crests/home.png");
        assertThat(recap.goalRecords().fastestGoal().awayTeamLogoUrl()).isEqualTo("/media/crests/away.png");
        assertThat(recap.goalRecords().latestGoal().avatarUrl()).isNotBlank();
        assertThat(recap.goalRecords().latestGoal().homeTeamLogoUrl()).isEqualTo("/media/crests/home.png");
        assertThat(recap.goalkeepersAndSaves().mostCleanSheets().avatarUrl()).isEqualTo("/media/avatars/volkov.png");
        assertThat(recap.teamRecords().bestAttack().logoUrl()).isEqualTo("/media/crests/home.png");
        assertThat(recap.teamRecords().bestDefense().logoUrl()).isNotBlank();
        assertThat(recap.teamRecords().longestWinStreak().logoUrl()).isNotBlank();
        assertThat(recap.matchRecords().biggestWin().homeTeamLogoUrl()).isEqualTo("/media/crests/home.png");
        assertThat(recap.matchRecords().biggestWin().awayTeamLogoUrl()).isEqualTo("/media/crests/away.png");
        assertThat(recap.matchRecords().highestScoringMatch().homeTeamLogoUrl()).isEqualTo("/media/crests/home.png");
        assertThat(recap.matchRecords().highestScoringMatch().awayTeamLogoUrl()).isEqualTo("/media/crests/away.png");
        assertThat(recap.matchRecords().mostCommonScore().score()).isEqualTo("4:2");
        assertThat(recap.matchRecords().mostCommonScore().count()).isEqualTo(2);

        assertThat(recap.funStats().bestGoalsPerMatch().playerId()).isEqualTo(scorer);
        assertThat(recap.funStats().bestGoalsPerMatch().avatarUrl()).isEqualTo("/media/avatars/smirnov.png");
        assertThat(recap.funStats().bestGoalsPerMatch().appearances()).isEqualTo(5);
        assertThat(recap.funStats().bestGoalsPerMatch().goalsPerMatch()).isEqualTo(1.6);
        assertThat(recap.funStats().hatTricks().total()).isEqualTo(2);
        assertThat(recap.funStats().hatTricks().leader().playerName()).isNotBlank();
        assertThat(recap.funStats().hatTricks().leader().avatarUrl()).isNotBlank();
        assertThat(recap.funStats().hatTricks().leader().count()).isEqualTo(1);
        assertThat(recap.funStats().ironMan().matches()).isEqualTo(5);
        assertThat(recap.funStats().ironMan().avatarUrl()).isNotBlank();
        assertThat(recap.funStats().fairPlayTeam().matches()).isEqualTo(5);
        assertThat(recap.funStats().fairPlayTeam().cards()).isEqualTo(0);
        assertThat(recap.funStats().fairPlayTeam().cardsPerMatch()).isEqualTo(0.0);
        assertThat(recap.funStats().fairPlayTeam().logoUrl()).isEqualTo("/media/crests/home.png");
        assertThat(recap.funStats().hottestDay().date()).isEqualTo("2026-09-01");
        assertThat(recap.funStats().hottestDay().goals()).isEqualTo(12);
        assertThat(recap.funStats().hottestDay().matches()).isEqualTo(2);

        JsonNode json = new ObjectMapper().valueToTree(recap);
        assertThat(json.path("attack").path("topAssister").path("avatarUrl").asText())
                .isEqualTo("/media/avatars/orlov.png");
        assertThat(json.path("matchRecords").path("mostCommonScore").path("score").asText()).isEqualTo("4:2");
        assertThat(json.path("funStats").path("hottestDay").path("date").asText()).isEqualTo("2026-09-01");
        assertThat(json.path("teamRecords").path("bestAttack").path("logoUrl").asText())
                .isEqualTo("/media/crests/home.png");
    }

    @Test
    void mostCommonScoreBreaksTiesByGoalSum() {
        UUID home = UUID.randomUUID();
        UUID away = UUID.randomUUID();
        Match threeOne = finished(home, away, 3, 1);
        Match oneThree = finished(home, away, 1, 3);
        Match twoTwoA = finished(home, away, 2, 2);
        Match twoTwoB = finished(home, away, 2, 2);

        RecapResponse recap = RecapCalculator.build(
                List.of(threeOne, oneThree, twoTwoA, twoTwoB),
                Map.of(),
                Map.of(),
                Map.of(),
                Map.of(home, team(home, "Физтех"), away, team(away, "Юристы")),
                Map.of()
        );

        assertThat(recap.matchRecords().mostCommonScore().score()).isEqualTo("3:1");
        assertThat(recap.matchRecords().mostCommonScore().count()).isEqualTo(2);
    }

    @Test
    void bestGoalsPerMatchRequiresFiveAppearances() {
        UUID home = UUID.randomUUID();
        UUID away = UUID.randomUUID();
        UUID scorer = UUID.randomUUID();
        Match match = finished(home, away, 4, 0);
        RecapResponse recap = RecapCalculator.build(
                List.of(match),
                Map.of(match.getId(), List.of(
                        goal(match.getId(), scorer, home, 80, 1),
                        goal(match.getId(), scorer, home, 120, 1),
                        goal(match.getId(), scorer, home, 160, 1),
                        goal(match.getId(), scorer, home, 200, 1)
                )),
                Map.of(),
                Map.of(scorer, profile(scorer, "Иван", "Смирнов")),
                Map.of(home, team(home, "Физтех"), away, team(away, "Юристы")),
                Map.of()
        );

        assertThat(recap.funStats().bestGoalsPerMatch()).isNull();
        assertThat(recap.funStats().hatTricks().total()).isEqualTo(1);
        assertThat(recap.funStats().hatTricks().leader().playerId()).isEqualTo(scorer);
        assertThat(recap.funStats().fairPlayTeam()).isNull();
        assertThat(recap.funStats().ironMan().matches()).isEqualTo(1);
    }

    @Test
    void hatTricksLeaderIsNullWhenNobodyScoredThree() {
        UUID home = UUID.randomUUID();
        UUID away = UUID.randomUUID();
        UUID scorer = UUID.randomUUID();
        Match match = finished(home, away, 2, 0);
        RecapResponse recap = RecapCalculator.build(
                List.of(match),
                Map.of(match.getId(), List.of(
                        goal(match.getId(), scorer, home, 80, 1),
                        goal(match.getId(), scorer, home, 120, 1)
                )),
                Map.of(),
                Map.of(scorer, profile(scorer, "Иван", "Смирнов")),
                Map.of(home, team(home, "Физтех"), away, team(away, "Юристы")),
                Map.of()
        );

        assertThat(recap.funStats().hatTricks().total()).isEqualTo(0);
        assertThat(recap.funStats().hatTricks().leader()).isNull();
    }

    @Test
    void forfeitMatchesStayOutOfFunStatsAndCommonScore() {
        UUID home = UUID.randomUUID();
        UUID away = UUID.randomUUID();
        UUID scorer = UUID.randomUUID();
        Match open = finished(home, away, 1, 0, Instant.parse("2026-09-10T12:00:00Z"));
        Match forfeit = finished(home, away, 5, 0, Instant.parse("2026-09-01T12:00:00Z"));
        forfeit.setForfeit(ForfeitSide.AWAY);

        RecapResponse recap = RecapCalculator.build(
                List.of(open, forfeit),
                Map.of(open.getId(), List.of(goal(open.getId(), scorer, home, 90, 1))),
                Map.of(),
                Map.of(scorer, profile(scorer, "Иван", "Смирнов")),
                Map.of(home, team(home, "Физтех"), away, team(away, "Юристы")),
                Map.of()
        );

        assertThat(recap.matchRecords().mostCommonScore().score()).isEqualTo("1:0");
        assertThat(recap.matchRecords().mostCommonScore().count()).isEqualTo(1);
        assertThat(recap.funStats().hottestDay().date()).isEqualTo("2026-09-10");
        assertThat(recap.funStats().hottestDay().goals()).isEqualTo(1);
    }

    @Test
    void fairPlayPrefersFewerCardsPerMatchThenMoreGames() {
        UUID home = UUID.randomUUID();
        UUID away = UUID.randomUUID();
        UUID extra = UUID.randomUUID();
        List<Match> matches = new ArrayList<>();
        Map<UUID, List<MatchEvent>> events = new HashMap<>();
        for (int i = 0; i < 5; i++) {
            Match match = finished(home, away, 1, 0);
            matches.add(match);
            events.put(match.getId(), List.of(card(match.getId(), UUID.randomUUID(), away, MatchEventType.YELLOW_CARD)));
        }
        Match sixth = finished(home, extra, 2, 0);
        matches.add(sixth);
        events.put(sixth.getId(), List.of());

        RecapResponse recap = RecapCalculator.build(
                matches,
                events,
                Map.of(),
                Map.of(),
                Map.of(
                        home, team(home, "Физтех", "/media/crests/home.png"),
                        away, team(away, "Юристы", "/media/crests/away.png"),
                        extra, team(extra, "Архитекторы", "/media/crests/extra.png")
                ),
                Map.of()
        );

        assertThat(recap.funStats().fairPlayTeam().teamName()).isEqualTo("Физтех");
        assertThat(recap.funStats().fairPlayTeam().cards()).isEqualTo(0);
        assertThat(recap.funStats().fairPlayTeam().matches()).isEqualTo(6);
        assertThat(recap.funStats().fairPlayTeam().logoUrl()).isEqualTo("/media/crests/home.png");
    }

    @Test
    void comebackIncludesTeamLogos() {
        UUID home = UUID.randomUUID();
        UUID away = UUID.randomUUID();
        UUID homeScorer = UUID.randomUUID();
        UUID awayScorer = UUID.randomUUID();
        Match match = finished(home, away, 3, 2);
        List<MatchEvent> events = List.of(
                goal(match.getId(), awayScorer, away, 60, 1),
                goal(match.getId(), awayScorer, away, 120, 1),
                goal(match.getId(), homeScorer, home, 400, 1),
                goal(match.getId(), homeScorer, home, 800, 2),
                goal(match.getId(), homeScorer, home, 1200, 2)
        );

        RecapResponse recap = RecapCalculator.build(
                List.of(match),
                Map.of(match.getId(), events),
                Map.of(),
                Map.of(
                        homeScorer, profile(homeScorer, "Иван", "Смирнов"),
                        awayScorer, profile(awayScorer, "Пётр", "Орлов")
                ),
                Map.of(
                        home, team(home, "Физтех", "/media/crests/home.png"),
                        away, team(away, "Юристы", "/media/crests/away.png")
                ),
                Map.of()
        );

        assertThat(recap.matchRecords().biggestComeback().homeTeamLogoUrl()).isEqualTo("/media/crests/home.png");
        assertThat(recap.matchRecords().biggestComeback().awayTeamLogoUrl()).isEqualTo("/media/crests/away.png");
    }

    private static Match finished(UUID home, UUID away, int homeScore, int awayScore) {
        return finished(home, away, homeScore, awayScore, Instant.parse("2026-09-01T12:00:00Z"));
    }

    private static Match finished(UUID home, UUID away, int homeScore, int awayScore, Instant finishedAt) {
        Match match = new Match();
        match.setId(UUID.randomUUID());
        match.setTournamentId(UUID.randomUUID());
        match.setHomeTeamId(home);
        match.setAwayTeamId(away);
        match.setStatus(MatchStatus.FINISHED);
        match.setHomeScore(homeScore);
        match.setAwayScore(awayScore);
        match.setFinishedAt(finishedAt);
        match.setForfeit(ForfeitSide.NONE);
        return match;
    }

    private static MatchEvent card(UUID matchId, UUID playerId, UUID teamId, MatchEventType type) {
        MatchEvent event = new MatchEvent();
        event.setId(UUID.randomUUID());
        event.setMatchId(matchId);
        event.setEventType(type);
        event.setPlayerId(playerId);
        event.setTeamId(teamId);
        event.setGameTime(60);
        event.setPeriod(1);
        event.setTimestamp(Instant.parse("2026-09-01T12:10:00Z"));
        event.setVoided(false);
        return event;
    }

    private static MatchLineupPlayer lineup(UUID matchId, UUID teamId, UUID playerId) {
        MatchLineupPlayer row = new MatchLineupPlayer();
        row.setMatchId(matchId);
        row.setTeamId(teamId);
        row.setPlayerId(playerId);
        row.setStarter(true);
        return row;
    }

    private static MatchEvent goal(UUID matchId, UUID playerId, UUID teamId, Integer gameTime, int period) {
        MatchEvent event = new MatchEvent();
        event.setId(UUID.randomUUID());
        event.setMatchId(matchId);
        event.setEventType(MatchEventType.GOAL);
        event.setPlayerId(playerId);
        event.setTeamId(teamId);
        event.setGameTime(gameTime);
        event.setPeriod(period);
        event.setTimestamp(Instant.parse("2026-09-01T12:10:00Z"));
        event.setVoided(false);
        return event;
    }

    private static PlayerProfile profile(UUID id, String first, String last) {
        PlayerProfile profile = new PlayerProfile();
        profile.setId(id);
        profile.setUserId(UUID.randomUUID());
        profile.setFirstName(first);
        profile.setLastName(last);
        return profile;
    }

    private static Team team(UUID id, String name) {
        return team(id, name, null);
    }

    private static Team team(UUID id, String name, String logoUrl) {
        Team team = new Team();
        team.setId(id);
        team.setName(name);
        team.setLogoUrl(logoUrl);
        return team;
    }
}
