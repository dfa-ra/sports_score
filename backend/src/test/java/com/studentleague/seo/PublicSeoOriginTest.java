package com.studentleague.seo;

import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;

import static org.assertj.core.api.Assertions.assertThat;

class PublicSeoOriginTest {

    @Test
    void forwardedHttpsWinsOverHttpScheme() {
        MockHttpServletRequest request = new MockHttpServletRequest("GET", "/api/v1/link-preview");
        request.setScheme("http");
        request.addHeader("Host", "itmoliga.ru");
        request.addHeader("X-Forwarded-Proto", "https");
        request.addHeader("X-Forwarded-Host", "itmoliga.ru");

        assertThat(PublicSeoController.origin(request, "http://localhost:5173"))
                .isEqualTo("https://itmoliga.ru");
    }

    @Test
    void httpsPublicUrlUpgradesProtoWhenProxySendsHttp() {
        MockHttpServletRequest request = new MockHttpServletRequest("GET", "/api/v1/link-preview");
        request.setScheme("http");
        request.addHeader("Host", "itmoliga.ru");
        request.addHeader("X-Forwarded-Proto", "http");

        assertThat(PublicSeoController.origin(request, "https://itmoliga.ru"))
                .isEqualTo("https://itmoliga.ru");
    }

    @Test
    void leagueHostUsesHttpsEvenWithoutForwardedProto() {
        MockHttpServletRequest request = new MockHttpServletRequest("GET", "/api/v1/link-preview");
        request.setScheme("http");
        request.addHeader("Host", "itmoliga.ru");

        assertThat(PublicSeoController.origin(request, "http://localhost:5173"))
                .isEqualTo("https://itmoliga.ru");
    }

    @Test
    void httpPublicUrlKeepsHttpOnANonLeagueHost() {
        MockHttpServletRequest request = new MockHttpServletRequest("GET", "/api/v1/link-preview");
        request.setScheme("http");
        request.addHeader("Host", "144.31.153.52:3000");
        request.addHeader("X-Forwarded-Proto", "http");

        assertThat(PublicSeoController.origin(request, "http://144.31.153.52:3000"))
                .isEqualTo("http://144.31.153.52:3000");
    }
}
