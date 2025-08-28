// Temporary type definitions for @nestjs/cqrs until package is properly installed

declare module '@nestjs/cqrs' {
  export interface ICommand {}
  export interface IQuery {}
  export interface IEvent {}
  export interface ICommandHandler<T extends ICommand> {
    execute(command: T): Promise<any>;
  }
  export interface IQueryHandler<T extends IQuery> {
    execute(query: T): Promise<any>;
  }
  export interface IEventHandler<T extends IEvent> {
    handle(event: T): Promise<void>;
  }
  
  export function CommandHandler(command: any): ClassDecorator;
  export function QueryHandler(query: any): ClassDecorator;
  export function EventsHandler(...events: any[]): ClassDecorator;
  
  export class CommandBus {
    execute<T extends ICommand>(command: T): Promise<any>;
  }
  
  export class QueryBus {
    execute<T extends IQuery>(query: T): Promise<any>;
  }
  
  export class EventBus {
    publish<T extends IEvent>(event: T): void;
    publishAll<T extends IEvent>(events: T[]): void;
  }
  
  export class CqrsModule {
    static forRoot(): any;
  }
}