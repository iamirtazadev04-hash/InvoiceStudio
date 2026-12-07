import { IsString, Matches, MaxLength, MinLength } from 'class-validator';
import {
  PASSWORD_LOWERCASE_PATTERN,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  PASSWORD_NUMBER_PATTERN,
  PASSWORD_SPECIAL_CHARACTER_PATTERN,
  PASSWORD_UPPERCASE_PATTERN,
} from '../../../common/constants/auth.constants';

export class ChangePasswordDto {
  @IsString()
  @MinLength(1)
  @MaxLength(PASSWORD_MAX_LENGTH)
  currentPassword!: string;

  @IsString()
  @MinLength(PASSWORD_MIN_LENGTH)
  @MaxLength(PASSWORD_MAX_LENGTH)
  @Matches(PASSWORD_UPPERCASE_PATTERN, {
    message: 'Password must contain at least one uppercase letter (A-Z)',
  })
  @Matches(PASSWORD_LOWERCASE_PATTERN, {
    message: 'Password must contain at least one lowercase letter (a-z)',
  })
  @Matches(PASSWORD_NUMBER_PATTERN, {
    message: 'Password must contain at least one number (0-9)',
  })
  @Matches(PASSWORD_SPECIAL_CHARACTER_PATTERN, {
    message: 'Password must contain at least one special character',
  })
  @Matches(/^\S+$/, { message: 'Password must not contain spaces' })
  newPassword!: string;
}
