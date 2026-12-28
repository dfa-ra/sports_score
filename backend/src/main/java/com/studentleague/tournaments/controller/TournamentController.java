package com.studentleague.tournaments.controller;

import com.studentleague.common.dto.PageResponse;
import com.studentleague.matches.dto.MatchResponse;
import com.studentleague.matches.service.MatchService;
import com.studentleague.security.UserPrincipal;
import com.studentleague.tournaments.domain.TournamentStatus;
import com.studentleague.tournaments.dto.CalendarImportResponse;
import com.studentleague.tournaments.dto.CreateTournamentRequest;
import com.studentleague.tournaments.dto.RegisterTeamRequest;
import com.studentleague.tournaments.dto.RecapExclusionRequest;
import com.studentleague.tournaments.dto.ReplaceTournamentTablesRequest;
import com.studentleague.tournaments.dto.TournamentCatalogResponse;
import com.studentleague.tournaments.dto.TournamentFormatResponse;
import com.studentleague.tournaments.dto.TournamentOverviewResponse;
import com.studentleague.tournaments.dto.TournamentResponse;
import com.studentleague.tournaments.dto.TournamentStandingsResponse;
import com.studentleague.tournaments.dto.TournamentTableResponse;
import com.studentleague.tournaments.dto.TournamentTeamResponse;
import com.studentleague.tournaments.dto.UpdateTournamentRequest;
import com.studentleague.tournaments.service.CalendarImportService;
import com.studentleague.tournaments.service.TournamentCatalogService;
import com.studentleague.tournaments.service.TournamentService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/tournaments")
@Tag(name = "Tournaments")
@SecurityRequirement(name = "bearerAuth")
public class TournamentController {

    private final TournamentService tournamentService;
    private final TournamentCatalogService tournamentCatalogService;
    private final MatchService matchService;
    private final CalendarImportService calendarImportService;

    public TournamentController(
            TournamentService tournamentService,
            TournamentCatalogService tournamentCatalogService,
            MatchService matchService,
            CalendarImportService calendarImportService
    ) {
        this.tournamentService = tournamentService;
        this.tournamentCatalogService = tournamentCatalogService;
        this.matchService = matchService;
        this.calendarImportService = calendarImportService;
    }

    @GetMapping
    @Operation(summary = "List tournaments")
    public PageResponse<TournamentResponse> list(
            @RequestParam(required = false) TournamentStatus status,
            @RequestParam(required = false) UUID sportId,
            @PageableDefault(size = 20, sort = "startDate", direction = Sort.Direction.DESC) Pageable pageable
    ) {
        return PageResponse.from(tournamentService.list(status, sportId, pageable));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Create tournament (ADMIN)")
    public TournamentResponse create(@Valid @RequestBody CreateTournamentRequest request) {
        return tournamentService.create(request);
    }

    @GetMapping("/catalog")
    @Operation(summary = "Public tournament directory with counts, stage, progress and winner")
    public List<TournamentCatalogResponse> catalog() {
        return tournamentCatalogService.catalog();
    }

    @GetMapping("/current")
    @Operation(summary = "Current (active or latest) tournament")
    public ResponseEntity<TournamentResponse> current() {
        TournamentResponse current = tournamentService.current();
        return current == null ? ResponseEntity.noContent().build() : ResponseEntity.ok(current);
    }

    @GetMapping("/formats")
    @Operation(summary = "Supported tournament formats")
    public List<TournamentFormatResponse> formats() {
        return tournamentService.formats();
    }

    @GetMapping("/{id}")
    @Operation(summary = "Get tournament")
    public TournamentResponse get(@PathVariable UUID id) {
        return tournamentService.get(id);
    }

    @GetMapping("/{id}/overview")
    @Operation(summary = "Tournament header: format, team count, stage, and tab counts")
    public TournamentOverviewResponse overview(@PathVariable UUID id) {
        return tournamentService.overview(id);
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Update tournament (ADMIN)")
    public TournamentResponse update(@PathVariable UUID id, @Valid @RequestBody UpdateTournamentRequest request) {
        return tournamentService.update(id, request);
    }

    @PatchMapping("/{id}/recap-exclusion")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Exclude or include a tournament in the year recap (ADMIN)")
    public TournamentResponse recapExclusion(
            @PathVariable UUID id,
            @Valid @RequestBody RecapExclusionRequest request
    ) {
        return tournamentService.setRecapExclusion(id, request.excludeFromRecap());
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Delete a tournament that has no played matches (ADMIN)")
    public void delete(@PathVariable UUID id) {
        tournamentService.delete(id);
    }

    @PostMapping("/{id}/teams")
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Register a team (captain of that team or ADMIN)")
    public TournamentTeamResponse register(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id,
            @Valid @RequestBody RegisterTeamRequest request
    ) {
        return tournamentService.registerTeam(principal, id, request);
    }

    @PostMapping("/{id}/teams/{teamId}/approve")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Approve a pending team registration (ADMIN)")
    public TournamentTeamResponse approve(@PathVariable UUID id, @PathVariable UUID teamId) {
        return tournamentService.approveTeam(id, teamId);
    }

    @PostMapping("/{id}/teams/{teamId}/restore")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Return a withdrawn entry to pending (ADMIN). Re-checks the squad the same way as registration.")
    public TournamentTeamResponse restore(@PathVariable UUID id, @PathVariable UUID teamId) {
        return tournamentService.restoreTeam(id, teamId);
    }

    @DeleteMapping("/{id}/teams/{teamId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Withdraw a team from the tournament (ADMIN). Keeps the entry as WITHDRAWN and deletes unplayed fixtures.")
    public void exclude(@PathVariable UUID id, @PathVariable UUID teamId) {
        tournamentService.excludeTeam(id, teamId);
    }

    @GetMapping("/{id}/teams")
    @Operation(summary = "List tournament participants. Anonymous and non-admin callers do not receive WITHDRAWN entries.")
    public List<TournamentTeamResponse> teams(@PathVariable UUID id) {
        return tournamentService.listTeams(id);
    }

    @GetMapping("/{id}/tables")
    @Operation(summary = "Tournament group tables and team assignments")
    public List<TournamentTableResponse> tables(@PathVariable UUID id) {
        return tournamentService.listTables(id);
    }

    @PutMapping("/{id}/tables")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Replace tournament group tables (ADMIN)")
    public List<TournamentTableResponse> replaceTables(
            @PathVariable UUID id,
            @Valid @RequestBody ReplaceTournamentTablesRequest request
    ) {
        return tournamentService.replaceTables(id, request);
    }

    @GetMapping("/{id}/standings")
    @Operation(summary = "Tournament standings from finished matches, grouped by tables")
    public TournamentStandingsResponse standings(@PathVariable UUID id) {
        return tournamentService.standings(id);
    }

    @GetMapping("/{id}/matches")
    @Operation(summary = "List matches in tournament")
    public PageResponse<MatchResponse> matches(
            @PathVariable UUID id,
            @PageableDefault(size = 20, sort = "scheduledAt", direction = Sort.Direction.ASC) Pageable pageable
    ) {
        return PageResponse.from(matchService.list(id, null, pageable));
    }

    @PostMapping(value = "/{id}/calendar/import", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Import calendar from CSV or Excel (ADMIN). Columns: date, time, home, away")
    public CalendarImportResponse importCalendar(
            @PathVariable UUID id,
            @RequestPart("file") MultipartFile file
    ) {
        return calendarImportService.importCalendar(id, file);
    }
}
