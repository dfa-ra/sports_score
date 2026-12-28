package com.studentleague.tournaments.dto;

import jakarta.validation.constraints.NotNull;

public record RecapExclusionRequest(@NotNull Boolean excludeFromRecap) {
}
