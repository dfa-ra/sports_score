package com.studentleague.recap.dto;

import java.util.List;
import java.util.UUID;

public record RecapResponse(
        int year,
        RecapSummary summary,
        RecapAttack attack,
        RecapGoalRecords goalRecords,
        RecapGoalsByTime goalsByTime,
        RecapTeamRecords teamRecords,
        RecapMatchRecords matchRecords,
        RecapGoalkeepers goalkeepersAndSaves,
        RecapDiscipline discipline,
        RecapPersonal personal
) {
    public record RecapSummary(
            Integer matchesPlayed,
            Integer goals,
            Double goalsPerMatch,
            Integer teams,
            Integer players,
            Integer tournamentsCount
    ) {
    }

    public record RecapAttack(
            List<RecapScorer> topScorers,
            RecapAssister topAssister,
            RecapContributions topGoalContributions,
            RecapDuo topDuo
    ) {
    }

    public record RecapScorer(
            UUID playerId,
            String playerName,
            String teamName,
            Integer goals,
            Integer appearances,
            String avatarUrl
    ) {
    }

    public record RecapAssister(
            UUID playerId,
            String playerName,
            String teamName,
            Integer assists
    ) {
    }

    public record RecapContributions(
            UUID playerId,
            String playerName,
            String teamName,
            Integer goals,
            Integer assists,
            Integer total
    ) {
    }

    public record RecapDuo(
            String scorerName,
            String assisterName,
            String teamName,
            Integer goalsTogether
    ) {
    }

    public record RecapGoalRecords(
            RecapTimedGoal fastestGoal,
            RecapTimedGoal latestGoal,
            RecapMatchHaul bestSingleMatchPerformance
    ) {
    }

    public record RecapTimedGoal(
            UUID playerId,
            String playerName,
            String teamName,
            UUID matchId,
            String homeTeamName,
            String awayTeamName,
            Integer homeScore,
            Integer awayScore,
            Integer gameTimeSeconds,
            Integer period
    ) {
    }

    public record RecapMatchHaul(
            UUID playerId,
            String playerName,
            String teamName,
            UUID matchId,
            String homeTeamName,
            String awayTeamName,
            Integer homeScore,
            Integer awayScore,
            Integer goals
    ) {
    }

    public record RecapGoalsByTime(
            List<RecapTimeBucket> buckets,
            RecapTimeBucket mostProductiveBucket,
            Integer firstHalfGoals,
            Integer secondHalfGoals,
            Double firstHalfShare,
            Double secondHalfShare,
            Integer lastTwoMinutesGoals
    ) {
    }

    public record RecapTimeBucket(
            Integer fromMinute,
            Integer toMinute,
            String label,
            Integer goals
    ) {
    }

    public record RecapTeamRecords(
            RecapTeamAttack bestAttack,
            RecapTeamDefense bestDefense,
            RecapWinStreak longestWinStreak
    ) {
    }

    public record RecapTeamAttack(
            UUID teamId,
            String teamName,
            Integer goals
    ) {
    }

    public record RecapTeamDefense(
            UUID teamId,
            String teamName,
            Double goalsAgainstAverage,
            Integer cleanSheets,
            Integer matches
    ) {
    }

    public record RecapWinStreak(
            UUID teamId,
            String teamName,
            Integer streak
    ) {
    }

    public record RecapMatchRecords(
            RecapMatchScore highestScoringMatch,
            RecapBiggestWin biggestWin,
            RecapComeback biggestComeback
    ) {
    }

    public record RecapMatchScore(
            UUID matchId,
            String homeTeamName,
            String awayTeamName,
            Integer homeScore,
            Integer awayScore,
            Integer goals
    ) {
    }

    public record RecapBiggestWin(
            UUID matchId,
            String homeTeamName,
            String awayTeamName,
            Integer homeScore,
            Integer awayScore,
            Integer goalDifference,
            String winnerTeamName
    ) {
    }

    public record RecapComeback(
            UUID matchId,
            String homeTeamName,
            String awayTeamName,
            Integer homeScore,
            Integer awayScore,
            Integer deficit,
            String teamName,
            String result
    ) {
    }

    public record RecapGoalkeepers(
            RecapCleanSheets mostCleanSheets
    ) {
    }

    public record RecapCleanSheets(
            UUID playerId,
            String playerName,
            String teamName,
            Integer cleanSheets
    ) {
    }

    public record RecapDiscipline(
            Integer totalYellowCards,
            Integer totalRedCards,
            RecapHottestMatch hottestMatch,
            RecapCleanestTeam cleanestTeam
    ) {
    }

    public record RecapHottestMatch(
            UUID matchId,
            String homeTeamName,
            String awayTeamName,
            Integer homeScore,
            Integer awayScore,
            Integer cards
    ) {
    }

    public record RecapCleanestTeam(
            UUID teamId,
            String teamName,
            Double cardsPerMatch,
            Integer matches,
            Integer cards
    ) {
    }

    public record RecapPersonal(
            UUID playerId,
            String playerName,
            String teamName,
            Integer appearances,
            Integer goals,
            Integer assists,
            RecapMatchHaul bestMatch
    ) {
    }
}
