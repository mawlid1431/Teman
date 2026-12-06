import { Module } from "@nestjs/common";
import { AiModule } from "../ai/ai.module";
import { ProfileModule } from "../profile/profile.module";
import { RemindersModule } from "../reminders/reminders.module";
import { TasksModule } from "../tasks/tasks.module";
import { AgentController } from "./agent.controller";
import { AgentService } from "./agent.service";
import { FishAgentClient } from "./fish-agent";

@Module({
  imports: [TasksModule, RemindersModule, ProfileModule, AiModule],
  controllers: [AgentController],
  providers: [AgentService, FishAgentClient],
})
export class AgentModule {}
