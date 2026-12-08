import { AccessLog } from './access-log.entity'
import { Client } from './client.entity'
import { Costume } from './costume.entity'
import { LoginAttempt } from './login-attempt.entity'
import { PasswordReset } from './password-reset.entity'
import { Payment } from './payment.entity'
import { Piece } from './piece.entity'
import { Rental } from './rental.entity'
import { Reservation } from './reservation.entity'
import { ReturnRecord } from './return-record.entity'
import { User } from './user.entity'

export { AccessLog, Client, Costume, LoginAttempt, PasswordReset, Payment, Piece, Rental, Reservation, ReturnRecord, User }

export const ALL_ENTITIES = [User, LoginAttempt, PasswordReset, AccessLog, Costume, Piece, Client, Reservation, Rental, ReturnRecord, Payment]
