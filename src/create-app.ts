import 'reflect-metadata';import {NestFactory} from '@nestjs/core';import type {NestExpressApplication} from '@nestjs/platform-express';import {AppModule} from './app.module';
export async function createApp(){const app=await NestFactory.create<NestExpressApplication>(AppModule,{logger:false});app.setGlobalPrefix('api/v1');app.useBodyParser('json',{limit:'8kb'});return app;}
