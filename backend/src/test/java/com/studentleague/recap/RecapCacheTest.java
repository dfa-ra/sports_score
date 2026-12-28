package com.studentleague.recap;

import com.studentleague.recap.dto.RecapResponse;
import org.junit.jupiter.api.Test;

import java.util.concurrent.atomic.AtomicInteger;

import static org.assertj.core.api.Assertions.assertThat;

class RecapCacheTest {

    @Test
    void publicPayloadIsReusedAndNeverStoresAPersonalBlock() {
        RecapCache cache = new RecapCache();
        AtomicInteger loads = new AtomicInteger();
        RecapResponse first = cache.get(() -> {
            loads.incrementAndGet();
            return empty();
        });
        RecapResponse second = cache.get(() -> {
            loads.incrementAndGet();
            return empty();
        });

        assertThat(loads.get()).isEqualTo(1);
        assertThat(first.personal()).isNull();
        assertThat(second.personal()).isNull();
        assertThat(second).isSameAs(first);
    }

    @Test
    void clearDropsTheCachedPayload() {
        RecapCache cache = new RecapCache();
        AtomicInteger loads = new AtomicInteger();
        cache.get(() -> {
            loads.incrementAndGet();
            return empty();
        });
        cache.clear();
        cache.get(() -> {
            loads.incrementAndGet();
            return empty();
        });

        assertThat(loads.get()).isEqualTo(2);
    }

    private static RecapResponse empty() {
        return new RecapResponse(2026, null, null, null, null, null, null, null, null, null, null);
    }
}
