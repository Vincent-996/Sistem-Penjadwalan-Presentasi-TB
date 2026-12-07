import type { Role } from "../generated/prisma/enums.js";

declare global {
    namespace Express {
        interface Request { user?: { id_user: number, role: Role } }
    }
}