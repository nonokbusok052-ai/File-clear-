import { Router, type IRouter } from "express";
import healthRouter from "./health";
import smtpRouter from "./smtp";
import emailRouter from "./email";

const router: IRouter = Router();

router.use(healthRouter);
router.use(smtpRouter);
router.use(emailRouter);

export default router;
