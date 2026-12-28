package com.studentleague.recap;

import com.studentleague.matches.repository.MatchEventRepository;
import com.studentleague.matches.repository.MatchLineupPlayerRepository;
import com.studentleague.matches.repository.MatchRepository;
import com.studentleague.players.repository.PlayerProfileRepository;
import com.studentleague.recap.dto.RecapResponse;
import com.studentleague.teams.repository.TeamRepository;
import com.studentleague.tournaments.repository.TournamentRepository;
import com.studentleague.users.repository.UserRepository;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class RecapServiceTest {

    @Test
    void emptyCorpusWhenEveryTournamentIsExcludedStillReturnsAYearPayload() {
        TournamentRepository tournaments = mock(TournamentRepository.class);
        when(tournaments.findByStatusInAndExcludeFromRecapFalseOrderByStartDateDescCreatedAtDesc(any()))
                .thenReturn(List.of());
        RecapService service = new RecapService(
                tournaments,
                mock(MatchRepository.class),
                mock(MatchEventRepository.class),
                mock(MatchLineupPlayerRepository.class),
                mock(PlayerProfileRepository.class),
                mock(TeamRepository.class),
                mock(UserRepository.class),
                new RecapCache()
        );

        RecapResponse recap = service.recap2026();

        assertThat(recap.year()).isEqualTo(2026);
        assertThat(recap.summary()).isNull();
        assertThat(recap.attack()).isNull();
        assertThat(recap.funStats()).isNull();
        assertThat(recap.personal()).isNull();
    }
}
