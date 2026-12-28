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
        RecapFunStats funStats,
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
            Integer assists,
            String avatarUrl
    ) {
    }

    public record RecapContributions(
            UUID playerId,
            String playerName,
            String teamName,
            Integer goals,
            Integer assists,
            Integer total,
            String avatarUrl
    ) {
    }

    public record RecapDuo(
            String scorerName,
            String assisterName,
            String teamName,
            Integer goalsTogether,
            String scorerAvatarUrl,
            String assisterAvatarUrl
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
            Integer period,
            String avatarUrl,
            String homeTeamLogoUrl,
            String awayTeamLogoUrl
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
            Integer goals,
            String avatarUrl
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
            Integer goals,
            String logoUrl
    ) {
    }

    public record RecapTeamDefense(
            UUID teamId,
            String teamName,
            Double goalsAgainstAverage,
            Integer cleanSheets,
            Integer matches,
            String logoUrl
    ) {
    }

    public record RecapWinStreak(
            UUID teamId,
            String teamName,
            Integer streak,
            String logoUrl
    ) {
    }

    public record RecapMatchRecords(
            RecapMatchScore highestScoringMatch,
            RecapBiggestWin biggestWin,
            RecapComeback biggestComeback,
            RecapCommonScore mostCommonScore
    ) {
    }

    public record RecapMatchScore(
            UUID matchId,
            String homeTeamName,
            String awayTeamName,
            Integer homeScore,
            Integer awayScore,
            Integer goals,
            String homeTeamLogoUrl,
            String awayTeamLogoUrl
    ) {
    }

    public record RecapBiggestWin(
            UUID matchId,
            String homeTeamName,
            String awayTeamName,
            Integer homeScore,
            Integer awayScore,
            Integer goalDifference,
            String winnerTeamName,
            String homeTeamLogoUrl,
            String awayTeamLogoUrl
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
            String result,
            String homeTeamLogoUrl,
            String awayTeamLogoUrl
    ) {
    }

    public record RecapCommonScore(
            String score,
            Integer count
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
            Integer cleanSheets,
            String avatarUrl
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

    public record RecapFunStats(
            RecapGoalsPerMatch bestGoalsPerMatch,
            RecapHatTricks hatTricks,
            RecapIronMan ironMan,
            RecapFairPlayTeam fairPlayTeam,
            RecapHottestDay hottestDay
    ) {
    }

    public record RecapGoalsPerMatch(
            UUID playerId,
            String playerName,
            String teamName,
            String avatarUrl,
            Integer goals,
            Integer appearances,
            Double goalsPerMatch
    ) {
    }

    public record RecapHatTricks(
            Integer total,
            RecapHatTrickLeader leader
    ) {
    }

    public record RecapHatTrickLeader(
            UUID playerId,
            String playerName,
            String teamName,
            String avatarUrl,
            Integer count
    ) {
    }

    public record RecapIronMan(
            UUID playerId,
            String playerName,
            String teamName,
            String avatarUrl,
            Integer matches
    ) {
    }

    public record RecapFairPlayTeam(
            UUID teamId,
            String teamName,
            String logoUrl,
            Integer cards,
            Integer matches,
            Double cardsPerMatch
    ) {
    }

    public record RecapHottestDay(
            String date,
            Integer goals,
            Integer matches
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
