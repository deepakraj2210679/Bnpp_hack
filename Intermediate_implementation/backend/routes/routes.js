import express from "express";
import { AddEntities, GetEntities, Update } from "../controller/controller.js";

const router = express.Router();

router.post("/add", AddEntities);
router.get("/GetAll", GetEntities);
router.put("/UpdateScore",Update);

export default router;
