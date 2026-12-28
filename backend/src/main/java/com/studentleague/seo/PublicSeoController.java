package com.studentleague.seo;

import com.studentleague.config.AppProperties;
import com.studentleague.matches.domain.MatchStatus;
import com.studentleague.matches.entity.Match;
import com.studentleague.matches.repository.MatchRepository;
import com.studentleague.players.entity.PlayerProfile;
import com.studentleague.players.repository.PlayerProfileRepository;
import com.studentleague.teams.domain.TeamMemberStatus;
import com.studentleague.teams.entity.Team;
import com.studentleague.teams.entity.TeamMember;
import com.studentleague.teams.repository.TeamMemberRepository;
import com.studentleague.teams.repository.TeamRepository;
import com.studentleague.tournaments.entity.Tournament;
import com.studentleague.tournaments.repository.TournamentRepository;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import jakarta.servlet.http.HttpServletRequest;

import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import java.util.regex.Pattern;

@RestController
public class PublicSeoController {

    static final int SITEMAP_LIMIT = 500;
    private static final Pattern HOST = Pattern.compile("^[A-Za-z0-9.-]+(?::\\d+)?$");
    private static final String SITE = "Лига ИТМО";
    private static final String SITE_GENITIVE = "Лиги ИТМО";

    private final TournamentRepository tournamentRepository;
    private final TeamRepository teamRepository;
    private final TeamMemberRepository teamMemberRepository;
    private final MatchRepository matchRepository;
    private final PlayerProfileRepository playerProfileRepository;
    private final String publicUrl;

    public PublicSeoController(
            TournamentRepository tournamentRepository,
            TeamRepository teamRepository,
            TeamMemberRepository teamMemberRepository,
            MatchRepository matchRepository,
            PlayerProfileRepository playerProfileRepository,
            AppProperties appProperties
    ) {
        this.tournamentRepository = tournamentRepository;
        this.teamRepository = teamRepository;
        this.teamMemberRepository = teamMemberRepository;
        this.matchRepository = matchRepository;
        this.playerProfileRepository = playerProfileRepository;
        this.publicUrl = appProperties == null ? null : appProperties.publicUrl();
    }

    @GetMapping(value = "/robots.txt", produces = "text/plain;charset=UTF-8")
    public ResponseEntity<String> robots(HttpServletRequest request) {
        String origin = origin(request);
        String body = """
                User-agent: *
                Allow: /
                Disallow: /admin
                Disallow: /referee
                Disallow: /analyst
                Disallow: /profile
                Disallow: /my-team
                Disallow: /login
                Disallow: /register
                Disallow: /forgot-password
                Disallow: /reset-password

                Sitemap: %s/sitemap.xml
                """.formatted(origin);
        return ResponseEntity.ok()
                .contentType(new MediaType("text", "plain", StandardCharsets.UTF_8))
                .body(body);
    }

    @GetMapping(value = "/sitemap.xml", produces = "application/xml")
    public ResponseEntity<String> sitemap(HttpServletRequest request) {
        String origin = origin(request);
        StringBuilder xml = new StringBuilder();
        xml.append("<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n");
        xml.append("<urlset xmlns=\"http://www.sitemaps.org/schemas/sitemap/0.9\">\n");
        for (String path : List.of(
                "/", "/table", "/calendar", "/live", "/tournaments", "/teams", "/players", "/privacy", "/terms"
        )) {
            appendUrl(xml, origin, path);
        }
        for (Tournament tournament : tournamentRepository.findAll(PageRequest.of(0, SITEMAP_LIMIT))) {
            appendUrl(xml, origin, "/tournaments/" + tournament.getId());
        }
        for (Team team : teamRepository.findByDisbandedFalse(PageRequest.of(0, SITEMAP_LIMIT))) {
            appendUrl(xml, origin, "/teams/" + team.getId());
        }
        PageRequest matches = PageRequest.of(0, SITEMAP_LIMIT, Sort.by(Sort.Direction.DESC, "scheduledAt"));
        for (Match match : matchRepository.findAll(matches)) {
            appendUrl(xml, origin, "/matches/" + match.getId());
        }
        PageRequest players = PageRequest.of(0, SITEMAP_LIMIT, Sort.by(Sort.Direction.ASC, "lastName"));
        for (PlayerProfile profile : playerProfileRepository.findAll(players)) {
            appendUrl(xml, origin, "/players/" + profile.getId());
        }
        xml.append("</urlset>\n");
        return ResponseEntity.ok()
                .contentType(new MediaType("application", "xml", StandardCharsets.UTF_8))
                .body(xml.toString());
    }

    @GetMapping(value = "/api/v1/link-preview", produces = "text/html;charset=UTF-8")
    public ResponseEntity<String> preview(
            HttpServletRequest request,
            @RequestHeader(value = "X-Preview-Path", required = false) String headerPath,
            @RequestParam(value = "path", required = false) String queryPath
    ) {
        String raw = headerPath != null && !headerPath.isBlank() ? headerPath : queryPath;
        String path = normalize(raw);
        if (path == null) {
            return html(HttpStatus.NOT_FOUND, request, "/404", "Такой страницы нет", "Страница не найдена.");
        }
        PageCopy copy = copyFor(path);
        if (copy == null) {
            return html(HttpStatus.NOT_FOUND, request, path, "Такой страницы нет", "Страница не найдена.");
        }
        return html(HttpStatus.OK, request, path, copy.title(), copy.description());
    }

    private PageCopy copyFor(String path) {
        if ("/".equals(path)) {
            return new PageCopy("Главная", SITE + ": бомбардиры и ассистенты");
        }
        PageCopy fixed = staticCopy(path);
        if (fixed != null) {
            return fixed;
        }
        return dynamicCopy(path);
    }

    private PageCopy staticCopy(String path) {
        return switch (path) {
            case "/table", "/statistics" -> new PageCopy(
                    "Таблица",
                    SITE + ": турнирная таблица, результаты, бомбардиры и ассистенты"
            );
            case "/calendar", "/matches" -> new PageCopy("Игры", SITE + ": календарь матчей");
            case "/live" -> new PageCopy("Live", "Матчи, которые идут сейчас.");
            case "/tournaments" -> new PageCopy("Турниры", SITE + ": турниры, вид спорта, сезон и формат");
            case "/teams" -> new PageCopy("Команды", SITE + ": команды");
            case "/players" -> new PageCopy("Игроки", SITE + ": поиск игроков");
            case "/privacy" -> new PageCopy("Политика конфиденциальности", "Как " + SITE + " обрабатывает персональные данные.");
            case "/terms" -> new PageCopy("Условия пользования", SITE + ": условия использования сайта");
            case "/login" -> new PageCopy("Вход", SITE + ": вход");
            case "/register" -> new PageCopy("Регистрация", SITE + ": регистрация");
            case "/forgot-password" -> new PageCopy("Восстановление пароля", SITE + ": восстановление пароля");
            case "/reset-password" -> new PageCopy("Новый пароль", SITE + ": новый пароль");
            case "/my-team" -> new PageCopy("Моя команда", SITE + ": моя команда");
            case "/profile" -> new PageCopy("Профиль", SITE + ": профиль");
            case "/admin" -> new PageCopy("Админ", SITE + ": управление лигой");
            case "/referee" -> new PageCopy("Судья", SITE + ": матчи судьи");
            case "/analyst" -> new PageCopy("Аналитик", SITE + ": матчи аналитика");
            case "/forbidden" -> new PageCopy("Недостаточно прав", SITE + ": недостаточно прав");
            case "/recap/2026" -> new PageCopy("Итоги 2026", "Итоги сезона 2026 Лиги ИТМО");
            default -> null;
        };
    }

    private PageCopy dynamicCopy(String path) {
        UUID id = idAfter(path, "/tournaments/");
        if (id != null) {
            return tournamentRepository.findById(id)
                    .map(tournament -> new PageCopy(tournament.getName(), SITE + ": " + tournament.getName()))
                    .orElse(null);
        }
        id = idAfter(path, "/teams/");
        if (id != null) {
            return teamRepository.findById(id)
                    .filter(team -> !team.isDisbanded())
                    .map(team -> new PageCopy(team.getName(), SITE + ": " + team.getName()))
                    .orElse(null);
        }
        id = idAfter(path, "/players/");
        if (id != null) {
            return playerProfileRepository.findById(id)
                    .map(profile -> new PageCopy(playerName(profile), playerDescription(profile)))
                    .orElse(null);
        }
        id = matchId(path);
        if (id != null) {
            return matchRepository.findById(id)
                    .map(this::matchCopy)
                    .orElse(null);
        }
        return null;
    }

    private static UUID matchId(String path) {
        UUID id = idAfter(path, "/matches/");
        if (id != null) {
            return id;
        }
        id = idAfter(path, "/referee/matches/");
        if (id != null) {
            return id;
        }
        return idAfter(path, "/analyst/matches/");
    }

    private PageCopy matchCopy(Match match) {
        String home = teamName(match.getHomeTeamId(), "Хозяева");
        String away = teamName(match.getAwayTeamId(), "Гости");
        String title = home + " — " + away;
        String description = SITE + ": матч " + title;
        if (scoreKnown(match.getStatus())) {
            description = description + ", счёт " + match.getHomeScore() + ":" + match.getAwayScore();
        }
        return new PageCopy(title, description);
    }

    private String teamName(UUID teamId, String fallback) {
        if (teamId == null) {
            return fallback;
        }
        return teamRepository.findById(teamId)
                .map(Team::getName)
                .map(String::trim)
                .filter(name -> !name.isEmpty())
                .orElse(fallback);
    }

    private static boolean scoreKnown(MatchStatus status) {
        return status == MatchStatus.LIVE || status == MatchStatus.PAUSED || status == MatchStatus.FINISHED;
    }

    private static String playerName(PlayerProfile profile) {
        String last = profile.getLastName() == null ? "" : profile.getLastName().trim();
        String first = profile.getFirstName() == null ? "" : profile.getFirstName().trim();
        String legal = (last + " " + first).trim();
        if (!legal.isEmpty()) {
            return legal;
        }
        if (profile.getDisplayName() != null && !profile.getDisplayName().isBlank()) {
            return profile.getDisplayName().trim();
        }
        return "Игрок";
    }

    private String playerDescription(PlayerProfile profile) {
        String name = playerName(profile);
        String team = activeTeamName(profile.getId());
        if (team == null) {
            return "Игрок " + SITE_GENITIVE + ": " + name;
        }
        return "Игрок " + SITE_GENITIVE + ": " + name + ", " + team;
    }

    private String activeTeamName(UUID playerId) {
        for (TeamMember member : teamMemberRepository.findByPlayerIdAndStatus(playerId, TeamMemberStatus.ACTIVE)) {
            Team team = teamRepository.findById(member.getTeamId()).orElse(null);
            if (team == null || team.isDisbanded() || team.getName() == null || team.getName().isBlank()) {
                continue;
            }
            return team.getName().trim();
        }
        return null;
    }

    private static UUID idAfter(String path, String prefix) {
        if (!path.startsWith(prefix)) {
            return null;
        }
        String raw = path.substring(prefix.length());
        if (raw.isEmpty() || raw.indexOf('/') >= 0) {
            return null;
        }
        try {
            return UUID.fromString(raw);
        } catch (IllegalArgumentException ex) {
            return null;
        }
    }

    private ResponseEntity<String> html(
            HttpStatus status,
            HttpServletRequest request,
            String path,
            String title,
            String description
    ) {
        String origin = origin(request);
        String url = origin + path;
        String image = origin + "/brand/logo-mark.png";
        String fullTitle = title.contains(SITE) ? title : title + " — " + SITE;
        String body = """
                <!doctype html>
                <html lang="ru">
                <head>
                <meta charset="utf-8">
                <title>%s</title>
                <meta name="description" content="%s">
                <link rel="canonical" href="%s">
                <meta property="og:title" content="%s">
                <meta property="og:description" content="%s">
                <meta property="og:url" content="%s">
                <meta property="og:image" content="%s">
                <meta property="og:type" content="website">
                <meta property="og:locale" content="ru_RU">
                <meta name="twitter:card" content="summary">
                <meta name="twitter:title" content="%s">
                <meta name="twitter:description" content="%s">
                <meta name="twitter:image" content="%s">
                </head>
                <body>
                <h1>%s</h1>
                <p>%s</p>
                </body>
                </html>
                """.formatted(
                esc(fullTitle), esc(description), esc(url),
                esc(fullTitle), esc(description), esc(url), esc(image),
                esc(fullTitle), esc(description), esc(image),
                esc(fullTitle), esc(description)
        );
        return ResponseEntity.status(status)
                .contentType(new MediaType("text", "html", StandardCharsets.UTF_8))
                .body(body);
    }

    private static void appendUrl(StringBuilder xml, String origin, String path) {
        xml.append("  <url><loc>").append(esc(origin + path)).append("</loc></url>\n");
    }

    private static String normalize(String raw) {
        if (raw == null || raw.isBlank()) {
            return "/";
        }
        String path = raw.trim();
        int query = path.indexOf('?');
        if (query >= 0) {
            path = path.substring(0, query);
        }
        int hash = path.indexOf('#');
        if (hash >= 0) {
            path = path.substring(0, hash);
        }
        if (!path.startsWith("/")) {
            path = "/" + path;
        }
        if (path.contains("\\") || path.contains("//") || path.contains("..")) {
            return null;
        }
        if (path.length() > 1 && path.endsWith("/")) {
            path = path.substring(0, path.length() - 1);
        }
        return path;
    }

    private String origin(HttpServletRequest request) {
        return origin(request, publicUrl);
    }

    static String origin(HttpServletRequest request, String publicUrl) {
        URI configured = configuredOrigin(publicUrl);
        String host = firstHop(request.getHeader("X-Forwarded-Host"), request.getHeader("Host"));
        if (host == null && configured != null) {
            host = hostPort(configured);
        }
        if (host == null) {
            host = "itmoliga.ru";
        }
        if (!HOST.matcher(host).matches()) {
            if (configured != null && configured.getHost() != null && HOST.matcher(hostPort(configured)).matches()) {
                return configured.getScheme().toLowerCase(Locale.ROOT) + "://" + hostPort(configured);
            }
            return "https://itmoliga.ru";
        }
        return scheme(request, configured, host) + "://" + host;
    }

    private static String scheme(HttpServletRequest request, URI configured, String host) {
        String forwarded = firstHop(request.getHeader("X-Forwarded-Proto"), null);
        if (forwarded != null) {
            forwarded = forwarded.toLowerCase(Locale.ROOT);
        }
        if ("https".equals(forwarded)) {
            return "https";
        }
        if (configured != null && "https".equalsIgnoreCase(configured.getScheme())) {
            return "https";
        }
        if (publicLeagueHost(host)) {
            return "https";
        }
        if ("http".equals(forwarded)) {
            return "http";
        }
        String requestScheme = request.getScheme() == null ? "" : request.getScheme().trim().toLowerCase(Locale.ROOT);
        if ("https".equals(requestScheme) || "http".equals(requestScheme)) {
            return requestScheme;
        }
        return "https";
    }

    private static boolean publicLeagueHost(String host) {
        String name = host.toLowerCase(Locale.ROOT);
        int colon = name.indexOf(':');
        if (colon >= 0) {
            name = name.substring(0, colon);
        }
        return "itmoliga.ru".equals(name) || name.endsWith(".itmoliga.ru");
    }

    private static URI configuredOrigin(String publicUrl) {
        if (publicUrl == null || publicUrl.isBlank()) {
            return null;
        }
        try {
            URI uri = URI.create(publicUrl.trim());
            String scheme = uri.getScheme();
            if (uri.getHost() == null) {
                return null;
            }
            if (scheme == null || !("https".equalsIgnoreCase(scheme) || "http".equalsIgnoreCase(scheme))) {
                return null;
            }
            return uri;
        } catch (IllegalArgumentException ex) {
            return null;
        }
    }

    private static String hostPort(URI uri) {
        String host = uri.getHost();
        int port = uri.getPort();
        if (port > 0 && port != 80 && port != 443) {
            return host + ":" + port;
        }
        return host;
    }

    private static String firstHop(String preferred, String fallback) {
        String value = preferred != null && !preferred.isBlank() ? preferred : fallback;
        if (value == null || value.isBlank()) {
            return null;
        }
        return value.split(",")[0].trim();
    }

    private static String esc(String value) {
        if (value == null) {
            return "";
        }
        return value
                .replace("&", "&amp;")
                .replace("<", "&lt;")
                .replace(">", "&gt;")
                .replace("\"", "&quot;");
    }

    private record PageCopy(String title, String description) {
    }
}
