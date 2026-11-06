import { IsNotEmpty, IsString } from 'class-validator';

export class FirebaseSocialLoginDto {
  @IsString()
  @IsNotEmpty()
  idToken!: string;
}
