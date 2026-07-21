import {Request, Response, NextFunction} from "express"
import {validationResult} from 'express-validator'
import ApiError from "../utils/ApiError"
import asyncHandler from "../utils/asyncHandler"

export const ValidateRequest = asyncHandler(async (req:Request, res:Response, next:NextFunction)=>{
    const errors = validationResult(req)

    if(!errors.isEmpty()){
        throw new ApiError(400, "Bad Request", errors.array());
    }else{
        next();
    }
});