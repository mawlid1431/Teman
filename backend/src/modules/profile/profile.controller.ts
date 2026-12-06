import { Body, Controller, Get, Post, Put } from "@nestjs/common";
import { ArrayMaxSize, IsArray, IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min } from "class-validator";
import { CurrentUser } from "../auth/current-user.decorator";
import { ENERGY_MAX, ENERGY_MIN, NAME_MAX } from "./profile-rules";
import {
  ENERGY_TIMES,
  LANGUAGES,
  LIFE_AREAS,
  STRUGGLES,
  TONES,
  type CheckIn,
  type EnergyTime,
  type LifeArea,
  type Profile,
  type ProfileLanguage,
  type ProfileView,
  type Struggle,
  type Tone,
} from "./profile.types";
import { ProfileService } from "./profile.service";

export class OnboardingDto {
  @IsOptional()
  @IsString()
  @MaxLength(NAME_MAX)
  name?: string;

  @IsIn(LANGUAGES)
  language!: ProfileLanguage;

  @IsArray()
  @ArrayMaxSize(STRUGGLES.length)
  @IsIn(STRUGGLES, { each: true })
  struggles: Struggle[] = [];

  @IsOptional()
  @IsIn(ENERGY_TIMES)
  bestEnergyTime?: EnergyTime;

  @IsOptional()
  @IsIn(LIFE_AREAS)
  lifeArea?: LifeArea;

  @IsIn(TONES)
  tone!: Tone;
}

export class CheckInDto {
  @IsInt()
  @Min(ENERGY_MIN)
  @Max(ENERGY_MAX)
  energy!: number;
}

@Controller()
export class ProfileController {
  constructor(private readonly profiles: ProfileService) {}

  @Get("profile")
  open(@CurrentUser() userId: string): Promise<ProfileView> {
    return this.profiles.open(userId);
  }

  @Put("profile")
  save(@CurrentUser() userId: string, @Body() body: OnboardingDto): Promise<Profile> {
    return this.profiles.saveOnboarding(userId, {
      name: body.name ?? null,
      language: body.language,
      struggles: body.struggles,
      bestEnergyTime: body.bestEnergyTime ?? null,
      lifeArea: body.lifeArea ?? null,
      tone: body.tone,
    });
  }

  @Post("checkins")
  checkIn(@CurrentUser() userId: string, @Body() body: CheckInDto): Promise<CheckIn> {
    return this.profiles.checkIn(userId, body.energy);
  }
}
