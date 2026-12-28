package com.studentleague.recap.controller;

import com.studentleague.recap.RecapService;
import com.studentleague.recap.dto.RecapResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/recap")
@Tag(name = "Recap")
public class RecapController {

    private final RecapService recapService;

    public RecapController(RecapService recapService) {
        this.recapService = recapService;
    }

    @GetMapping("/2026")
    @Operation(summary = "Public 2026 season recap. Personal block is filled only for the signed-in player.")
    public ResponseEntity<RecapResponse> recap2026() {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .header("Vary", "Authorization")
                .body(recapService.recap2026());
    }
}
