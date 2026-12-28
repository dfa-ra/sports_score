package com.studentleague.recap;

import com.studentleague.recap.dto.RecapResponse;
import org.springframework.stereotype.Component;

import java.util.concurrent.atomic.AtomicReference;
import java.util.function.Supplier;

/**
 * Holds the public 2026 recap for five minutes. The personal block is never stored here.
 */
@Component
public class RecapCache {

    static final long TTL_NANOS = 300_000_000_000L;

    private final AtomicReference<Slot> slot = new AtomicReference<>();

    public RecapResponse get(Supplier<RecapResponse> loader) {
        long now = System.nanoTime();
        Slot cached = slot.get();
        if (cached != null && cached.expiresAtNanos - now > 0) {
            return cached.value;
        }
        RecapResponse loaded = loader.get();
        if (loaded != null) {
            slot.set(new Slot(loaded, System.nanoTime() + TTL_NANOS));
        }
        return loaded;
    }

    public void clear() {
        slot.set(null);
    }

    private record Slot(RecapResponse value, long expiresAtNanos) {
    }
}
