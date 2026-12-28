package com.studentleague.tournaments;

import com.studentleague.matches.domain.MatchStatus;
import com.studentleague.matches.entity.Match;
import com.studentleague.matches.repository.MatchRepository;
import com.studentleague.recap.RecapCache;
import com.studentleague.sports.repository.SportRepository;
import com.studentleague.support.AbstractIntegrationTest;
import com.studentleague.teams.entity.Team;
import com.studentleague.teams.repository.TeamRepository;
import com.studentleague.tournaments.domain.TournamentStatus;
import com.studentleague.tournaments.entity.Tournament;
import com.studentleague.tournaments.repository.TournamentRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class RecapExclusionIntegrationTest extends AbstractIntegrationTest {

    @Autowired
    private RecapCache recapCache;

    @Autowired
    private TournamentRepository tournamentRepository;

    @Autowired
    private TeamRepository teamRepository;

    @Autowired
    private MatchRepository matchRepository;

    @Autowired
    private SportRepository sportRepository;

    @BeforeEach
    void clearRecapCache() {
        recapCache.clear();
    }

    @Test
    void createdTournamentDefaultsToIncludedInRecap() throws Exception {
        String admin = createAdminAndLogin("recap-ex-default-" + System.nanoTime() + "@example.com", "Str0ngPass!");
        String sportId = sportId();
        String body = mockMvc.perform(post("/api/v1/tournaments")
                        .header("Authorization", auth(admin))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"Обычный турнир","sportId":"%s","seasonYear":2026,"format":"ROUND_ROBIN","status":"REGISTRATION"}
                                """.formatted(sportId)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.excludeFromRecap").value(false))
                .andReturn()
                .getResponse()
                .getContentAsString();
        String id = objectMapper.readTree(body).get("id").asText();

        mockMvc.perform(get("/api/v1/tournaments/" + id))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.excludeFromRecap").value(false));
        String list = mockMvc.perform(get("/api/v1/tournaments").param("size", "500"))
                .andExpect(status().isOk())
                .andReturn()
                .getResponse()
                .getContentAsString();
        var listed = objectMapper.readTree(list).get("content");
        boolean found = false;
        for (var item : listed) {
            if (id.equals(item.get("id").asText())) {
                assertThat(item.get("excludeFromRecap").asBoolean()).isFalse();
                found = true;
                break;
            }
        }
        assertThat(found).isTrue();
    }

    @Test
    void adminCanToggleRecapExclusionAndPutStillAcceptsTheFlag() throws Exception {
        String admin = createAdminAndLogin("recap-ex-admin-" + System.nanoTime() + "@example.com", "Str0ngPass!");
        String sportId = sportId();
        String id = createTournament(admin, sportId);

        mockMvc.perform(patch("/api/v1/tournaments/" + id + "/recap-exclusion")
                        .header("Authorization", auth(admin))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"excludeFromRecap":true}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(id))
                .andExpect(jsonPath("$.excludeFromRecap").value(true));
        mockMvc.perform(get("/api/v1/tournaments/" + id))
                .andExpect(jsonPath("$.excludeFromRecap").value(true));

        mockMvc.perform(patch("/api/v1/tournaments/" + id + "/recap-exclusion")
                        .header("Authorization", auth(admin))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"excludeFromRecap":false}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.excludeFromRecap").value(false));

        mockMvc.perform(put("/api/v1/tournaments/" + id)
                        .header("Authorization", auth(admin))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"excludeFromRecap":true}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.excludeFromRecap").value(true));
        mockMvc.perform(put("/api/v1/tournaments/" + id)
                        .header("Authorization", auth(admin))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"Турнир без смены флага"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.excludeFromRecap").value(true));
    }

    @Test
    void nonAdminCannotToggleRecapExclusion() throws Exception {
        String admin = createAdminAndLogin("recap-ex-guard-" + System.nanoTime() + "@example.com", "Str0ngPass!");
        String id = createTournament(admin, sportId());
        String fan = registerAndLogin("recap-ex-fan-" + System.nanoTime() + "@example.com", "Str0ngPass!");

        mockMvc.perform(patch("/api/v1/tournaments/" + id + "/recap-exclusion")
                        .header("Authorization", auth(fan))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"excludeFromRecap":true}
                                """))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/v1/tournaments/" + id))
                .andExpect(jsonPath("$.excludeFromRecap").value(false));
    }

    @Test
    void recapIgnoresMatchesFromExcludedTournaments() throws Exception {
        String admin = createAdminAndLogin("recap-ex-stats-" + System.nanoTime() + "@example.com", "Str0ngPass!");
        long stamp = System.nanoTime();
        String jokeHome = "JokeHome" + stamp;
        String jokeAway = "JokeAway" + stamp;

        Tournament joke = tournament("JokeCup" + stamp, TournamentStatus.FINISHED);
        Tournament league = tournament("LeagueCup" + stamp, TournamentStatus.FINISHED);
        match(joke.getId(), team(jokeHome).getId(), team(jokeAway).getId(), 10, 0);
        match(league.getId(), team("LeagueHome" + stamp).getId(), team("LeagueAway" + stamp).getId(), 1, 0);
        recapCache.clear();

        var before = recapJson();
        assertThat(before.path("year").asInt()).isEqualTo(2026);
        assertThat(before.toString()).contains(jokeHome);
        int tournamentsBefore = before.path("summary").path("tournamentsCount").asInt();
        int matchesBefore = before.path("summary").path("matchesPlayed").asInt();
        int goalsBefore = before.path("summary").path("goals").asInt();

        mockMvc.perform(patch("/api/v1/tournaments/" + joke.getId() + "/recap-exclusion")
                        .header("Authorization", auth(admin))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"excludeFromRecap":true}
                                """))
                .andExpect(status().isOk());

        assertThat(tournamentRepository
                .findByStatusInAndExcludeFromRecapFalseOrderByStartDateDescCreatedAtDesc(List.of(
                        TournamentStatus.REGISTRATION, TournamentStatus.ACTIVE, TournamentStatus.FINISHED
                )))
                .extracting(Tournament::getId)
                .contains(league.getId())
                .doesNotContain(joke.getId());

        var after = recapJson();
        String afterJson = after.toString();
        assertThat(after.path("year").asInt()).isEqualTo(2026);
        assertThat(afterJson).doesNotContain(jokeHome);
        assertThat(afterJson).doesNotContain(jokeAway);
        assertThat(after.path("summary").path("tournamentsCount").asInt()).isEqualTo(tournamentsBefore - 1);
        assertThat(after.path("summary").path("matchesPlayed").asInt()).isEqualTo(matchesBefore - 1);
        assertThat(after.path("summary").path("goals").asInt()).isEqualTo(goalsBefore - 10);
    }

    private com.fasterxml.jackson.databind.JsonNode recapJson() throws Exception {
        return objectMapper.readTree(
                mockMvc.perform(get("/api/v1/recap/2026"))
                        .andExpect(status().isOk())
                        .andReturn()
                        .getResponse()
                        .getContentAsByteArray()
        );
    }

    private String createTournament(String admin, String sportId) throws Exception {
        String body = mockMvc.perform(post("/api/v1/tournaments")
                        .header("Authorization", auth(admin))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"Турнир recap","sportId":"%s","seasonYear":2026,"format":"ROUND_ROBIN","status":"REGISTRATION"}
                                """.formatted(sportId)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.excludeFromRecap").value(false))
                .andReturn()
                .getResponse()
                .getContentAsString();
        return objectMapper.readTree(body).get("id").asText();
    }

    private Tournament tournament(String name, TournamentStatus status) {
        Tournament tournament = new Tournament();
        tournament.setName(name);
        tournament.setSportId(sportRepository.findAll().getFirst().getId());
        tournament.setSeasonYear(2026);
        tournament.setStatus(status);
        tournament.setFormat("ROUND_ROBIN");
        return tournamentRepository.saveAndFlush(tournament);
    }

    private Team team(String name) {
        Team team = new Team();
        team.setName(name);
        return teamRepository.saveAndFlush(team);
    }

    private Match match(UUID tournamentId, UUID homeId, UUID awayId, int homeScore, int awayScore) {
        Match match = new Match();
        match.setTournamentId(tournamentId);
        match.setSportId(sportRepository.findAll().getFirst().getId());
        match.setHomeTeamId(homeId);
        match.setAwayTeamId(awayId);
        match.setStatus(MatchStatus.FINISHED);
        match.setHomeScore(homeScore);
        match.setAwayScore(awayScore);
        match.setFinishedAt(Instant.parse("2026-09-01T12:00:00Z"));
        match.setScheduledAt(Instant.parse("2026-09-01T10:00:00Z"));
        return matchRepository.saveAndFlush(match);
    }

    private String sportId() throws Exception {
        return objectMapper.readTree(
                mockMvc.perform(get("/api/v1/sports")).andReturn().getResponse().getContentAsString()
        ).get(0).get("id").asText();
    }
}
