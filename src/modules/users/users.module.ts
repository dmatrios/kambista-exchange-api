import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { USER_REPOSITORY } from './application/user-repository.port';
import { User, UserSchema } from './infrastructure/user.schema';
import { MongooseUserRepository } from './infrastructure/mongoose-user.repository';
import { UsersService } from './users.service';

@Module({
  imports: [
    MongooseModule.forFeature([{ name: User.name, schema: UserSchema }]),
  ],
  providers: [
    UsersService,
    { provide: USER_REPOSITORY, useClass: MongooseUserRepository },
  ],
  exports: [UsersService],
})
export class UsersModule {}
