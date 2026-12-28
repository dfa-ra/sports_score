package com.studentleague.security;

import com.studentleague.config.AppProperties;
import com.studentleague.gallery.DisabledGalleryMediaFilter;
import com.studentleague.users.domain.Role;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.access.expression.method.DefaultMethodSecurityExpressionHandler;
import org.springframework.security.access.expression.method.MethodSecurityExpressionHandler;
import org.springframework.security.access.hierarchicalroles.RoleHierarchy;
import org.springframework.security.access.hierarchicalroles.RoleHierarchyImpl;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.authentication.configuration.AuthenticationConfiguration;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.boot.web.servlet.FilterRegistrationBean;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.security.web.header.writers.CacheControlHeadersWriter;
import org.springframework.security.web.header.writers.DelegatingRequestMatcherHeaderWriter;
import org.springframework.security.web.util.matcher.AntPathRequestMatcher;
import org.springframework.security.web.util.matcher.NegatedRequestMatcher;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import java.util.List;

@Configuration
@EnableMethodSecurity
public class SecurityConfig {

    private final JwtAuthenticationFilter jwtAuthenticationFilter;
    private final DisabledGalleryMediaFilter disabledGalleryMediaFilter;
    private final AppProperties appProperties;
    private final RestAuthenticationEntryPoint authenticationEntryPoint;
    private final RestAccessDeniedHandler accessDeniedHandler;
    private final TeamManageAuthorizationManager teamManageAuthorizationManager;

    public SecurityConfig(
            JwtAuthenticationFilter jwtAuthenticationFilter,
            DisabledGalleryMediaFilter disabledGalleryMediaFilter,
            AppProperties appProperties,
            RestAuthenticationEntryPoint authenticationEntryPoint,
            RestAccessDeniedHandler accessDeniedHandler,
            TeamManageAuthorizationManager teamManageAuthorizationManager
    ) {
        this.jwtAuthenticationFilter = jwtAuthenticationFilter;
        this.disabledGalleryMediaFilter = disabledGalleryMediaFilter;
        this.appProperties = appProperties;
        this.authenticationEntryPoint = authenticationEntryPoint;
        this.accessDeniedHandler = accessDeniedHandler;
        this.teamManageAuthorizationManager = teamManageAuthorizationManager;
    }

    @Bean
    SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        http
                .csrf(AbstractHttpConfigurer::disable)
                .cors(Customizer.withDefaults())
                .sessionManagement(sm -> sm.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .headers(headers -> headers
                        .cacheControl(cache -> cache.disable())
                        .addHeaderWriter(new DelegatingRequestMatcherHeaderWriter(
                                new NegatedRequestMatcher(new AntPathRequestMatcher("/media/**")),
                                new CacheControlHeadersWriter())))
                .exceptionHandling(ex -> ex
                        .authenticationEntryPoint(authenticationEntryPoint)
                        .accessDeniedHandler(accessDeniedHandler))
                .authorizeHttpRequests(auth -> auth
                        .requestMatchers(
                                "/v3/api-docs",
                                "/v3/api-docs/**",
                                "/swagger-ui",
                                "/swagger-ui/**",
                                "/swagger-ui.html",
                                "/swagger-resources/**",
                                "/webjars/swagger-ui/**",
                                "/actuator/**",
                                "/h2-console/**"
                        ).denyAll()
                        .requestMatchers(HttpMethod.GET, "/robots.txt", "/sitemap.xml", "/api/v1/link-preview").permitAll()
                        .requestMatchers(HttpMethod.HEAD, "/robots.txt", "/sitemap.xml", "/api/v1/link-preview").permitAll()
                        .requestMatchers(
                                "/api/v1/health",
                                "/api/v1/auth/register",
                                "/api/v1/auth/login",
                                "/api/v1/auth/google",
                                "/api/v1/auth/forgot-password",
                                "/api/v1/auth/reset-password",
                                "/api/v1/auth/refresh",
                                "/api/v1/auth/logout",
                                "/api/v1/auth/photo",
                                "/api/v1/auth/photo-ticket",
                                "/ws",
                                "/ws/**",
                                "/websocket",
                                "/websocket/**",
                                "/media/**"
                        ).permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/v1/players/me", "/api/v1/teams/mine").authenticated()
                        .requestMatchers(HttpMethod.HEAD, "/api/v1/players/me", "/api/v1/teams/mine").authenticated()
                        .requestMatchers(HttpMethod.GET, "/api/v1/matches/*/availability").authenticated()
                        .requestMatchers(HttpMethod.HEAD, "/api/v1/matches/*/availability").authenticated()
                        .requestMatchers(HttpMethod.POST, "/api/v1/matches/*/availability")
                        .hasAnyRole("PLAYER", "CAPTAIN", "ADMIN")
                        .requestMatchers(HttpMethod.GET, "/api/v1/tournaments/*/playoff-qualify").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.PUT, "/api/v1/tournaments/*/playoff-qualify").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.POST, "/api/v1/tournaments/*/playoff-qualify/**").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.GET,
                                "/api/v1/tournaments",
                                "/api/v1/tournaments/**",
                                "/api/v1/matches",
                                "/api/v1/matches/**",
                                "/api/v1/teams",
                                "/api/v1/teams/**",
                                "/api/v1/players",
                                "/api/v1/players/**",
                                "/api/v1/statistics/**",
                                "/api/v1/sports",
                                "/api/v1/sports/**",
                                "/api/v1/home",
                                "/api/v1/home/**",
                                "/api/v1/recap",
                                "/api/v1/recap/**",
                                "/api/v1/gallery",
                                "/api/v1/gallery/**"
                        ).permitAll()
                        .requestMatchers(HttpMethod.HEAD,
                                "/api/v1/tournaments",
                                "/api/v1/tournaments/**",
                                "/api/v1/matches",
                                "/api/v1/matches/**",
                                "/api/v1/teams",
                                "/api/v1/teams/**",
                                "/api/v1/players",
                                "/api/v1/players/**",
                                "/api/v1/statistics/**",
                                "/api/v1/sports",
                                "/api/v1/sports/**",
                                "/api/v1/home",
                                "/api/v1/home/**",
                                "/api/v1/recap",
                                "/api/v1/recap/**",
                                "/api/v1/gallery",
                                "/api/v1/gallery/**"
                        ).permitAll()
                        .requestMatchers(HttpMethod.OPTIONS, "/**").permitAll()
                        .requestMatchers("/api/v1/admin/**").hasRole("ADMIN")
                        .requestMatchers(
                                "/api/v1/users",
                                "/api/v1/users/**",
                                "/api/v1/referees",
                                "/api/v1/referees/**"
                        ).hasRole("ADMIN")
                        .requestMatchers(HttpMethod.POST, "/api/v1/uploads/admin/gallery").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.PUT, "/api/v1/admin/matches/*/goalkeeper").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.PUT, "/api/v1/referee/matches/*/goalkeeper")
                        .hasAnyRole("REFEREE", "ADMIN")
                        // Role checks live here so they run before @Valid. Method security is too late.
                        .requestMatchers(HttpMethod.POST, "/api/v1/tournaments").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.PUT, "/api/v1/tournaments/*").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.PATCH, "/api/v1/tournaments/*/recap-exclusion").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.PUT, "/api/v1/tournaments/*/tables").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.POST, "/api/v1/tournaments/*/calendar/import").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.POST, "/api/v1/tournaments/*/teams/*/approve").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.POST, "/api/v1/tournaments/*/teams/*/restore").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.DELETE, "/api/v1/tournaments/*/teams/*").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.POST, "/api/v1/tournaments/*/teams").hasAnyRole("CAPTAIN", "ADMIN")
                        .requestMatchers(HttpMethod.POST, "/api/v1/tournaments/*/playoff").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.PUT, "/api/v1/tournaments/*/playoff", "/api/v1/tournaments/*/playoff/**")
                        .hasRole("ADMIN")
                        .requestMatchers(HttpMethod.PUT, "/api/v1/tournaments/*/matches/*/group").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.POST, "/api/v1/matches").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.PUT, "/api/v1/matches/*").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.PUT, "/api/v1/matches/*/lineups")
                        .hasAnyRole("CAPTAIN", "REFEREE", "ADMIN")
                        .requestMatchers(HttpMethod.DELETE, "/api/v1/matches/*").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.POST, "/api/v1/matches/*/referees").hasRole("ADMIN")
                        .requestMatchers("/api/v1/analyst/**").hasAnyRole("ANALYST", "ADMIN")
                        .requestMatchers("/api/v1/referee/**").hasAnyRole("REFEREE", "ADMIN")
                        .requestMatchers(HttpMethod.POST, "/api/v1/teams").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.DELETE, "/api/v1/teams/*").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.PUT, "/api/v1/teams/*").access(teamManageAuthorizationManager)
                        .requestMatchers(HttpMethod.PUT, "/api/v1/teams/*/captain").access(teamManageAuthorizationManager)
                        .requestMatchers(HttpMethod.POST, "/api/v1/teams/*/members").access(teamManageAuthorizationManager)
                        .requestMatchers(HttpMethod.DELETE, "/api/v1/teams/*/members/*").access(teamManageAuthorizationManager)
                        .requestMatchers(HttpMethod.POST, "/api/v1/uploads/teams/*/logo").access(teamManageAuthorizationManager)
                        .anyRequest().authenticated())
                .addFilterBefore(jwtAuthenticationFilter, UsernamePasswordAuthenticationFilter.class)
                .addFilterAfter(disabledGalleryMediaFilter, JwtAuthenticationFilter.class);
        return http.build();
    }

    @Bean
    FilterRegistrationBean<DisabledGalleryMediaFilter> disabledGalleryMediaFilterRegistration(
            DisabledGalleryMediaFilter filter
    ) {
        FilterRegistrationBean<DisabledGalleryMediaFilter> registration = new FilterRegistrationBean<>(filter);
        registration.setEnabled(false);
        return registration;
    }

    @Bean
    PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    AuthenticationManager authenticationManager(AuthenticationConfiguration configuration) throws Exception {
        return configuration.getAuthenticationManager();
    }

    @Bean
    RoleHierarchy roleHierarchy() {
        return RoleHierarchyImpl.fromHierarchy("""
                ROLE_CAPTAIN > ROLE_PLAYER
                ROLE_PLAYER > ROLE_FAN
                """);
    }

    @Bean
    static MethodSecurityExpressionHandler methodSecurityExpressionHandler(RoleHierarchy roleHierarchy) {
        DefaultMethodSecurityExpressionHandler handler = new DefaultMethodSecurityExpressionHandler();
        handler.setRoleHierarchy(roleHierarchy);
        return handler;
    }

    @Bean
    CorsConfigurationSource corsConfigurationSource() {
        CorsConfiguration configuration = new CorsConfiguration();
        configuration.setAllowedOrigins(appProperties.cors().allowedOrigins());
        configuration.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
        configuration.setAllowedHeaders(List.of("*"));
        configuration.setAllowCredentials(true);
        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", configuration);
        return source;
    }

    // Keep Role enum referenced for clarity in OpenAPI/docs generation paths.
    @SuppressWarnings("unused")
    private Role[] roles() {
        return Role.values();
    }
}
